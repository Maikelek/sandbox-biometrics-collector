import { useCallback, useEffect, useRef } from 'react';
import api, { API_URL } from '../api';

const FLUSH_INTERVAL_MS = 30000;
const MAX_BUFFER = 5000;
const MAX_PENDING_EVENTS = 20000;
const MAX_RETRIES = 5;
const MAX_INSERT_LENGTH = 100000;
const WHITESPACE_INSERT_RE = /^[\r\n]*[ \t]*$/;
const BEACON_EVENTS = 1200;

const activeFlushers = new Set();

export const flushAllKeystrokes = () =>
  Promise.all([...activeFlushers].map((flush) => flush().catch(() => {})));

export const newSessionId = () =>
  (window.crypto?.randomUUID?.() ||
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);

const PERMANENT_FAILURES = [400, 401, 403, 404, 413];

const useKeystrokeCapture = ({ enabled, problemId, language }) => {
  const bufferRef = useRef([]);
  const pendingRef = useRef([]);
  const startRef = useRef(null);
  const sessionIdRef = useRef(null);
  if (sessionIdRef.current === null) sessionIdRef.current = newSessionId();
  const disposablesRef = useRef([]);
  const contextRef = useRef({ enabled, language });
  const sessionProblemRef = useRef(problemId);

  contextRef.current = { enabled, language };

  const cutBatch = useCallback(() => {
    if (bufferRef.current.length === 0) return;
    pendingRef.current.push({
      payload: {
        problemId: Number(sessionProblemRef.current),
        sessionId: sessionIdRef.current,
        language: contextRef.current.language,
        events: bufferRef.current,
      },
      retries: 0,
    });
    bufferRef.current = [];

    let total = pendingRef.current.reduce((n, b) => n + b.payload.events.length, 0);
    while (total > MAX_PENDING_EVENTS && pendingRef.current.length > 1) {
      total -= pendingRef.current.shift().payload.events.length;
    }
  }, []);

  const flush = useCallback(async () => {
    if (!contextRef.current.enabled) {
      bufferRef.current = [];
      pendingRef.current = [];
      return;
    }
    cutBatch();

    const batches = pendingRef.current;
    pendingRef.current = [];
    const failed = [];

    for (const batch of batches) {
      try {
        await api.post('/biometrics/keystrokes', batch.payload);
      } catch (err) {
        const status = err.response?.status;
        const retries = batch.retries + 1;
        if (!PERMANENT_FAILURES.includes(status) && retries <= MAX_RETRIES) {
          failed.push({ ...batch, retries });
        } else {
          console.error('Keystroke batch dropped:', status || err.message);
        }
      }
    }
    pendingRef.current = failed.concat(pendingRef.current);
  }, [cutBatch]);

  const flushWithBeacon = useCallback(() => {
    if (!contextRef.current.enabled || !navigator.sendBeacon) return;
    cutBatch();

    const remaining = [];
    for (const batch of pendingRef.current) {
      const { events, ...meta } = batch.payload;
      for (let i = 0; i < events.length; i += BEACON_EVENTS) {
        const chunk = { ...meta, events: events.slice(i, i + BEACON_EVENTS) };
        const body = new Blob([JSON.stringify(chunk)], { type: 'text/plain' });
        if (!navigator.sendBeacon(`${API_URL}/biometrics/keystrokes`, body)) {
          remaining.push({ payload: chunk, retries: batch.retries });
        }
      }
    }
    pendingRef.current = remaining;
  }, [cutBatch]);

  const pushEvent = useCallback((fields) => {
    const now = performance.now();
    if (startRef.current === null) startRef.current = now;
    const entry = { t: Math.round((now - startRef.current) * 10) / 10, ...fields };
    bufferRef.current.push(entry);
    if (bufferRef.current.length >= MAX_BUFFER) flush();
    return entry;
  }, [flush]);

  const record = useCallback((type, event) => {
    if (!contextRef.current.enabled) return;
    const browserEvent = event.browserEvent || event;
    if (browserEvent.repeat) return;
    pushEvent({ type, code: (browserEvent.code || 'Unidentified').slice(0, 32) });
  }, [pushEvent]);

  const attach = useCallback((editor) => {
    disposablesRef.current.forEach(d => d.dispose());
    let candidates = [];
    let pasteInTick = false;
    const endOfTick = () => { candidates = []; pasteInTick = false; };
    const startTick = () => { if (!candidates.length && !pasteInTick) setTimeout(endOfTick, 0); };

    const onPaste = (e) => {
      if (!contextRef.current.enabled) return;
      const model = editor.getModel && editor.getModel();
      const n = model && e && e.range ? model.getValueInRange(e.range).length : 0;
      if (n < 1) return;
      startTick();
      if (candidates.length) {
        const [first, ...rest] = candidates;
        first.type = 'p';
        first.n = Math.min(n, MAX_INSERT_LENGTH);
        bufferRef.current = bufferRef.current.filter((ev) => !rest.includes(ev));
        candidates = [];
      } else {
        pushEvent({ type: 'p', n: Math.min(n, MAX_INSERT_LENGTH) });
      }
      pasteInTick = true;
    };

    const onContent = (e) => {
      if (!contextRef.current.enabled || e.isFlush || e.isUndoing || e.isRedoing || pasteInTick) return;
      for (const change of e.changes) {
        if (WHITESPACE_INSERT_RE.test(change.text)) continue;
        const n = change.text.length - (change.rangeLength || 0);
        if (n <= 2) continue;
        startTick();
        candidates.push(pushEvent({ type: 'i', n: Math.min(n, MAX_INSERT_LENGTH) }));
      }
    };

    disposablesRef.current = [
      editor.onKeyDown(e => record('d', e)),
      editor.onKeyUp(e => record('u', e)),
      editor.onDidPaste(onPaste),
      editor.onDidChangeModelContent(onContent),
    ];
  }, [record, pushEvent]);

  useEffect(() => {
    activeFlushers.add(flush);
    return () => activeFlushers.delete(flush);
  }, [flush]);

  useEffect(() => {
    const interval = setInterval(flush, FLUSH_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushWithBeacon();
    };
    window.addEventListener('pagehide', flushWithBeacon);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('pagehide', flushWithBeacon);
      document.removeEventListener('visibilitychange', onVisibility);
      disposablesRef.current.forEach(d => d.dispose());
      disposablesRef.current = [];
      flush();
    };
  }, [flush, flushWithBeacon]);

  useEffect(() => {
    sessionProblemRef.current = problemId;
    sessionIdRef.current = newSessionId();
    startRef.current = null;
    return () => {
      cutBatch();
      flush();
    };
  }, [problemId, flush, cutBatch]);

  return { attach, flush, cutBatch };
};

export default useKeystrokeCapture;
