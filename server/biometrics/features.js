'use strict';

const C = require('./constants');

const SYMBOL_RE = /^(Minus|Equal|Bracket\w+|Semicolon|Quote|Comma|Period|Slash|Backslash|Backquote|Tab|Numpad\w+)$/;

function keyClass(code) {
  if (/^Key[A-Z]$/.test(code)) return 'letter';
  if (/^Digit\d$/.test(code) || /^Numpad\d$/.test(code)) return 'digit';
  if (code === 'Space') return 'space';
  if (code === 'Enter' || code === 'NumpadEnter') return 'enter';
  if (code === 'Backspace') return 'backspace';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'shift';
  if (SYMBOL_RE.test(code)) return 'symbol';
  return null;
}

function isPrintable(code) {
  const cls = keyClass(code);
  return cls !== null && cls !== 'backspace' && cls !== 'shift';
}

function quantile(sorted, q) {
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function sortedCopy(arr) {
  return arr.slice().sort((a, b) => a - b);
}

function median(arr) {
  return quantile(sortedCopy(arr), 0.5);
}

function iqr(arr) {
  const s = sortedCopy(arr);
  return quantile(s, 0.75) - quantile(s, 0.25);
}

function push(map, key, val) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(val);
}

function extractFeatures(sessions, { codeLength, starterLength, firstSample = true }) {
  const dwells = new Map();
  const pairFlights = new Map();
  const classFlights = new Map();
  const gaps = [];
  const bursts = [];
  const backspaceRuns = [];
  let keystrokes = 0;
  let rolloverCount = 0;
  let backspaces = 0;
  let shiftLeft = 0;
  let shiftRight = 0;
  let ctrl = 0;
  let arrows = 0;
  let homeEnd = 0;
  let tabs = 0;
  let pastedChars = 0;
  let insertedChars = 0;
  let inserts = 0;
  let activeIntervals = 0;
  let activeMs = 0;

  for (const session of sessions) {
    const down = new Map();
    let prev = null;
    let burstLen = 0;
    let segStart = null;
    let backspaceRun = 0;

    const closeBurst = () => {
      if (burstLen > 0) bursts.push(burstLen);
      burstLen = 0;
    };
    const closeSegment = (endT) => {
      if (segStart !== null) activeMs += endT - segStart;
      segStart = null;
    };
    const closeBackspaceRun = () => {
      if (backspaceRun > 0) backspaceRuns.push(backspaceRun);
      backspaceRun = 0;
    };

    for (const e of session) {
      if (e.type === 'p') {
        pastedChars += Number(e.n) || 0;
        continue;
      }
      if (e.type === 'i') {
        insertedChars += Number(e.n) || 0;
        inserts++;
        continue;
      }
      if (e.type === 'u') {
        const t0 = down.get(e.code);
        if (t0 !== undefined) {
          down.delete(e.code);
          const cls = keyClass(e.code);
          const d = e.t - t0;
          if (cls && d >= 0 && d < C.PAUSE_SHORT_MS) push(dwells, cls, d);
        }
        continue;
      }
      if (e.type !== 'd') continue;
      for (const [c, t0] of down) if (e.t - t0 > C.PAUSE_SHORT_MS) down.delete(c);
      if (down.has(e.code)) continue;
      const heldPrintable = [...down.keys()].some(isPrintable);
      down.set(e.code, e.t);
      const code = e.code;

      if (code === 'Backspace') {
        backspaces++;
        backspaceRun++;
        continue;
      }
      closeBackspaceRun();
      if (code === 'ShiftLeft') shiftLeft++;
      else if (code === 'ShiftRight') shiftRight++;
      else if (code === 'ControlLeft' || code === 'ControlRight') ctrl++;
      else if (/^Arrow/.test(code)) arrows++;
      else if (code === 'Home' || code === 'End') homeEnd++;

      if (!isPrintable(code)) continue;
      const cls = keyClass(code);
      keystrokes++;
      if (code === 'Tab') tabs++;
      if (heldPrintable) rolloverCount++;

      if (prev) {
        const gap = e.t - prev.t;
        if (gap >= 0) {
          gaps.push(gap);
          if (gap < C.PAUSE_SHORT_MS) {
            push(pairFlights, `${prev.code}>${code}`, gap);
            push(classFlights, `${prev.cls}>${cls}`, gap);
            activeIntervals++;
          }
          if (gap < C.BURST_GAP_MS) burstLen++;
          else {
            closeBurst();
            burstLen = 1;
          }
          if (gap >= C.PAUSE_SHORT_MS) {
            closeSegment(prev.t);
            segStart = e.t;
          }
        }
      } else {
        burstLen = 1;
        segStart = e.t;
      }
      prev = { code, cls, t: e.t };
    }
    closeBurst();
    closeBackspaceRun();
    if (prev) closeSegment(prev.t);
  }

  const values = {};
  const set = (name, v, n) => {
    if (n > 0 && Number.isFinite(v)) values[name] = { v, n };
  };

  for (const [cls, arr] of dwells) {
    set(`dwell.${cls}`, median(arr), arr.length);
    set(`dwellIqr.${cls}`, iqr(arr), arr.length);
  }
  for (const [k, arr] of pairFlights) set(`flight.pair.${k}`, median(arr), arr.length);
  for (const [k, arr] of classFlights) set(`flight.class.${k}`, median(arr), arr.length);

  set('rollover', rolloverCount / keystrokes, keystrokes);
  set('speed', activeMs > 0 ? (activeIntervals / activeMs) * 60000 : NaN, activeIntervals);
  const share = (pred) => gaps.filter(pred).length / gaps.length;
  set('pause.short', share((g) => g >= C.PAUSE_SHORT_MS && g < C.PAUSE_LONG_MS), gaps.length);
  set('pause.long', share((g) => g >= C.PAUSE_LONG_MS), gaps.length);
  if (bursts.length) set('burst.median', median(bursts), bursts.length);
  set('correction.ratio', backspaces / (keystrokes + backspaces), keystrokes + backspaces);
  if (backspaceRuns.length) set('correction.run', median(backspaceRuns), backspaceRuns.length);
  set('shift.leftShare', shiftLeft / (shiftLeft + shiftRight), shiftLeft + shiftRight);
  set('ctrl.per100', (ctrl / keystrokes) * 100, keystrokes);
  set('nav.arrowShare', arrows / (arrows + homeEnd), arrows + homeEnd);
  set('nav.homeEndShare', homeEnd / (arrows + homeEnd), arrows + homeEnd);
  set('tab.share', tabs / keystrokes, keystrokes);

  const written = codeLength - starterLength;
  set('insert.share', insertedChars / Math.max(1, written), inserts);
  const measurable = firstSample && written > 0;
  const hard = {
    coverage: measurable ? keystrokes / written : null,
    pastedChars,
    pasteShare: measurable ? pastedChars / written : null,
  };

  return { version: C.FEATURE_VERSION, keystrokes, values, hard };
}

module.exports = { extractFeatures, keyClass, isPrintable };
