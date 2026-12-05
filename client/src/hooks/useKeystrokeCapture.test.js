import { renderHook, act } from '@testing-library/react';
import api from '../api';
import useKeystrokeCapture, { flushAllKeystrokes } from './useKeystrokeCapture';

jest.mock('../api', () => ({
  __esModule: true,
  default: { post: jest.fn() },
  API_URL: 'http://api.test',
}));

const fakeEditor = () => {
  const handlers = { down: [], up: [], paste: [], content: [] };
  let value = '';
  return {
    getModel: () => ({ getValueInRange: () => value }),
    onDidPaste: (fn) => { handlers.paste.push(fn); return { dispose: jest.fn() }; },
    onDidChangeModelContent: (fn) => { handlers.content.push(fn); return { dispose: jest.fn() }; },
    insert(text, { paste = false, pasteFirst = false, rangeLength = 0, ...flags } = {}) {
      value = text;
      const change = () => handlers.content.forEach((fn) => fn({
        changes: [{ text, rangeLength }], isUndoing: false, isRedoing: false, isFlush: false, ...flags,
      }));
      const pasted = () => handlers.paste.forEach((fn) => fn({ range: {} }));
      if (pasteFirst) { pasted(); change(); return; }
      change();
      if (paste) pasted();
    },
    onKeyDown: (fn) => { handlers.down.push(fn); return { dispose: jest.fn() }; },
    onKeyUp: (fn) => { handlers.up.push(fn); return { dispose: jest.fn() }; },
    press(code) {
      handlers.down.forEach((fn) => fn({ browserEvent: { code, repeat: false } }));
      handlers.up.forEach((fn) => fn({ browserEvent: { code, repeat: false } }));
    },
    hold(code) {
      handlers.down.forEach((fn) => fn({ browserEvent: { code, repeat: true } }));
    },
  };
};

const setup = (props) => {
  const editor = fakeEditor();
  const view = renderHook((p) => useKeystrokeCapture(p), { initialProps: props });
  act(() => view.result.current.attach(editor));
  return { editor, ...view };
};

beforeEach(() => {
  api.post.mockReset();
  api.post.mockResolvedValue({ status: 201 });
});

it('sends key down/up timing with the problem, session and language', async () => {
  const { editor, result } = setup({ enabled: true, problemId: '7', language: 'python' });
  editor.press('KeyA');
  editor.hold('KeyB');

  await act(() => result.current.flush());

  expect(api.post).toHaveBeenCalledTimes(1);
  const [url, payload] = api.post.mock.calls[0];
  expect(url).toBe('/biometrics/keystrokes');
  expect(payload.problemId).toBe(7);
  expect(payload.language).toBe('python');
  expect(payload.sessionId).toEqual(expect.any(String));
  expect(payload.events.map((e) => [e.type, e.code])).toEqual([['d', 'KeyA'], ['u', 'KeyA']]);
  expect(payload.events[0].t).toBe(0);
});

it('captures nothing without consent', async () => {
  const { editor, result } = setup({ enabled: false, problemId: '7', language: 'python' });
  editor.press('KeyA');
  await act(() => result.current.flush());
  expect(api.post).not.toHaveBeenCalled();
});

it('keeps a failed batch attributed to its original problem', async () => {
  api.post.mockRejectedValueOnce(new Error('Network Error'));
  const { editor, result, rerender } = setup({ enabled: true, problemId: '1', language: 'python' });
  editor.press('KeyA');
  await act(() => result.current.flush());

  rerender({ enabled: true, problemId: '2', language: 'python' });
  editor.press('KeyB');
  await act(() => result.current.flush());

  const sent = api.post.mock.calls.slice(1).map(([, p]) => [p.problemId, p.events[0].code]);
  expect(sent).toEqual(expect.arrayContaining([[1, 'KeyA'], [2, 'KeyB']]));
});

it('drops batches the server rejects permanently', async () => {
  api.post.mockRejectedValueOnce({ response: { status: 400 } });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const { editor, result } = setup({ enabled: true, problemId: '1', language: 'python' });
  editor.press('KeyA');
  await act(() => result.current.flush());
  await act(() => result.current.flush());
  expect(api.post).toHaveBeenCalledTimes(1);
  console.error.mockRestore();
});

it('flushAllKeystrokes sends pending data (used before logout)', async () => {
  const { editor } = setup({ enabled: true, problemId: '3', language: 'python' });
  editor.press('KeyC');
  await act(() => flushAllKeystrokes());
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post.mock.calls[0][1].problemId).toBe(3);
});

const tick = () => new Promise((r) => setTimeout(r, 5));
const sentEvents = () => api.post.mock.calls.flatMap(([, p]) => p.events);

it('records paste length without text', async () => {
  const { editor, result } = setup({ enabled: true, problemId: '7', language: 'python' });
  editor.press('KeyA');
  editor.insert('x'.repeat(120), { paste: true });
  await tick();
  await act(() => result.current.flush());

  const events = sentEvents();
  expect(events.filter((e) => e.type === 'p')).toEqual([{ t: expect.any(Number), type: 'p', n: 120 }]);
  expect(events.some((e) => e.type === 'i')).toBe(false);
  const strings = [];
  JSON.stringify(api.post.mock.calls[0][1], (k, v) => { if (typeof v === 'string') strings.push(v); return v; });
  expect(strings.filter((s) => s.length > 32)).toEqual([]);
});

it('records a paste once when the paste event comes before the content change', async () => {
  const { editor, result } = setup({ enabled: true, problemId: '7', language: 'python' });
  editor.insert('y'.repeat(50), { paste: true, pasteFirst: true });
  await tick();
  await act(() => result.current.flush());
  expect(sentEvents().map((e) => [e.type, e.n])).toEqual([['p', 50]]);
});

it('records multi-character inserts (autocomplete) as i, ignores short, undo and flush', async () => {
  const { editor, result } = setup({ enabled: true, problemId: '7', language: 'python' });
  editor.insert('print');
  editor.insert('()');
  editor.insert('abcdef', { isUndoing: true });
  editor.insert('abcdef', { isRedoing: true });
  editor.insert('abcdef', { isFlush: true });
  await tick();
  await act(() => result.current.flush());
  expect(sentEvents().map((e) => [e.type, e.n])).toEqual([['i', 5]]);
});

it('does not record inserts without consent', async () => {
  const { editor, result } = setup({ enabled: false, problemId: '7', language: 'python' });
  editor.insert('x'.repeat(10), { paste: true });
  await tick();
  await act(() => result.current.flush());
  expect(api.post).not.toHaveBeenCalled();
});

it('ignores Enter with auto-indent and Tab (whitespace-only inserts)', async () => {
  const { editor, result } = setup({ enabled: true, problemId: '7', language: 'python' });
  editor.press('Enter');
  editor.insert('\n        ');
  editor.insert('\r\n    ');
  editor.press('Tab');
  editor.insert('    ');
  editor.insert('\t\t\t');
  await tick();
  await act(() => result.current.flush());
  expect(sentEvents().filter((e) => e.type !== 'd' && e.type !== 'u')).toEqual([]);
});

it('records only the net inserted length of a completion that replaces typed text', async () => {
  const { editor, result } = setup({ enabled: true, problemId: '7', language: 'python' });
  editor.insert('print', { rangeLength: 2 });
  editor.insert('prin', { rangeLength: 2 });
  await tick();
  await act(() => result.current.flush());
  expect(sentEvents().map((e) => [e.type, e.n])).toEqual([['i', 3]]);
});
