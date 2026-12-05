'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { extractFeatures } = require('./features');
const { synthSession } = require('./testing/synth');

const OPTS = { codeLength: 100, starterLength: 0 };

function taps(list) {
  const ev = [];
  for (const [code, t, dwell] of list) {
    ev.push({ t, type: 'd', code }, { t: t + dwell, type: 'u', code });
  }
  return ev.sort((a, b) => a.t - b.t);
}

test('dwell median per class', () => {
  const s = taps(Array.from({ length: 10 }, (_, i) => ['KeyA', i * 200, 80]));
  const f = extractFeatures([s], OPTS);
  assert.equal(f.values['dwell.letter'].v, 80);
  assert.equal(f.values['dwell.letter'].n, 10);
  assert.equal(f.values['dwellIqr.letter'].v, 0);
});

test('flight pairs counted down->down', () => {
  const s = taps(Array.from({ length: 12 }, (_, i) => [i % 2 ? 'KeyE' : 'KeyD', i * 120, 70]));
  const f = extractFeatures([s], OPTS);
  assert.equal(f.values['flight.pair.KeyD>KeyE'].v, 120);
  assert.equal(f.values['flight.pair.KeyD>KeyE'].n, 6);
  assert.equal(f.values['flight.class.letter>letter'].v, 120);
});

test('shift side share', () => {
  const s = taps([
    ['ShiftLeft', 0, 100], ['ShiftLeft', 300, 100], ['ShiftLeft', 600, 100], ['ShiftRight', 900, 100],
  ]);
  const f = extractFeatures([s], OPTS);
  assert.equal(f.values['shift.leftShare'].v, 0.75);
  assert.equal(f.values['shift.leftShare'].n, 4);
});

test('coverage and paste', () => {
  const s = taps(Array.from({ length: 40 }, (_, i) => ['KeyA', i * 150, 60]));
  s.push({ t: 99999, type: 'p', n: 160 });
  const f = extractFeatures([s], { codeLength: 220, starterLength: 20 });
  assert.equal(f.keystrokes, 40);
  assert.equal(f.hard.coverage, 0.2);
  assert.equal(f.hard.pasteShare, 0.8);
  assert.equal(f.hard.pastedChars, 160);
});

test('coverage is null without a positive written length', () => {
  const f = extractFeatures([], { codeLength: 20, starterLength: 20 });
  assert.equal(f.hard.coverage, null);
  assert.equal(f.hard.pasteShare, null);
});

test('empty input', () => {
  const f = extractFeatures([], { codeLength: 100, starterLength: 0 });
  assert.equal(f.version, 1);
  assert.equal(f.keystrokes, 0);
  assert.equal(f.hard.coverage, 0);
  assert.deepEqual(f.values, {});
});

test('auto-repeat ignored, sessions not joined', () => {
  const s1 = [
    { t: 0, type: 'd', code: 'KeyA' }, { t: 30, type: 'd', code: 'KeyA' },
    { t: 60, type: 'd', code: 'KeyA' }, { t: 100, type: 'u', code: 'KeyA' },
    ...taps([['KeyB', 200, 50]]),
  ];
  const s2 = taps([['KeyC', 0, 50], ['KeyD', 150, 50]]);
  const f = extractFeatures([s1, s2], OPTS);
  assert.equal(f.keystrokes, 4);
  assert.equal(f.values['flight.pair.KeyA>KeyB'].v, 200);
  assert.equal(f.values['flight.pair.KeyC>KeyD'].v, 150);
  assert.equal(f.values['flight.pair.KeyB>KeyC'], undefined);
  assert.equal(f.values['dwell.letter'].n, 4);
});

test('rollover, corrections, nav and tab features', () => {
  const s = [
    { t: 0, type: 'd', code: 'KeyA' }, { t: 50, type: 'd', code: 'KeyB' },
    { t: 80, type: 'u', code: 'KeyA' }, { t: 120, type: 'u', code: 'KeyB' },
    ...taps([['Backspace', 300, 40], ['Backspace', 400, 40], ['KeyC', 500, 40], ['Tab', 600, 40],
      ['ArrowLeft', 700, 40], ['ArrowUp', 800, 40], ['Home', 900, 40], ['ControlLeft', 1000, 40]]),
  ];
  const f = extractFeatures([s], OPTS);
  assert.equal(f.keystrokes, 4);
  assert.equal(f.values.rollover.v, 0.25);
  assert.equal(f.values['correction.run'].v, 2);
  assert.equal(f.values['nav.arrowShare'].v, 2 / 3);
  assert.equal(f.values['nav.homeEndShare'].v, 1 / 3);
  assert.equal(f.values['tab.share'].v, 0.25);
  assert.equal(f.values['ctrl.per100'].v, 25);
});

test('pauses, bursts and speed', () => {
  const s = taps([['KeyA', 0, 50], ['KeyB', 200, 50], ['KeyC', 400, 50], ['KeyD', 3400, 50], ['KeyE', 3600, 50],
    ['KeyF', 20000, 50]]);
  const f = extractFeatures([s], OPTS);
  assert.equal(f.values['pause.short'].v, 0.2);
  assert.equal(f.values['pause.long'].v, 0.2);
  assert.equal(f.values['burst.median'].v, 2);
  assert.equal(f.values.speed.v, (3 / 600) * 60000);
});

test('synthSession is deterministic and reflects options', () => {
  assert.deepEqual(synthSession({ seed: 7 }), synthSession({ seed: 7 }));
  assert.notDeepEqual(synthSession({ seed: 7 }), synthSession({ seed: 8 }));
  const fast = extractFeatures([synthSession({ seed: 1, keys: 300, flightMs: 100 })], OPTS);
  const slow = extractFeatures([synthSession({ seed: 1, keys: 300, flightMs: 300 })], OPTS);
  assert.ok(fast.values.speed.v > slow.values.speed.v);
  const right = extractFeatures([synthSession({ seed: 2, keys: 400, shiftSide: 'right' })], OPTS);
  assert.equal(right.values['shift.leftShare'].v, 0);
  const pasted = extractFeatures([synthSession({ seed: 3, keys: 50, pastes: [100] })], { codeLength: 150, starterLength: 0 });
  assert.equal(pasted.hard.pastedChars, 100);
});

test('lost keyup does not corrupt the rest of the session', () => {
  const s = [{ t: 0, type: 'd', code: 'KeyV' }];
  const rest = taps(Array.from({ length: 10 }, (_, i) => [i % 2 ? 'KeyB' : 'KeyV', 5000 + i * 200, 60]));
  const f = extractFeatures([s.concat(rest)], OPTS);
  assert.equal(f.keystrokes, 11);
  assert.equal(f.values.rollover.v, 0);
});

test('all flight pairs are kept (no per-sample cap)', () => {
  const codes = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `Key${c}`)
    .concat(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Minus', 'Equal', 'Comma', 'Period', 'Semicolon', 'Quote']);
  const s = taps(codes.map((c, i) => [c, i * 150, 50]));
  const pairs = Object.keys(extractFeatures([s], OPTS).values).filter((k) => k.startsWith('flight.pair.'));
  assert.equal(pairs.length, 35);
});

test('insert events do not affect paste, they feed insert.share', () => {
  const f = extractFeatures([[{ t: 0, type: 'i', n: 30 }, { t: 10, type: 'i', n: 10 }]], { codeLength: 100, starterLength: 0 });
  assert.equal(f.hard.pastedChars, 0);
  assert.equal(f.hard.pasteShare, 0);
  assert.equal(f.values['insert.share'].v, 0.4);
});

test('insert.share divides by at least 1 when the code did not grow', () => {
  const f = extractFeatures([[{ t: 0, type: 'i', n: 5 }]], { codeLength: 20, starterLength: 20 });
  assert.equal(f.values['insert.share'].v, 5);
  assert.equal(f.hard.pasteShare, null);
});

test('paste and insert together: only paste counts as pasted', () => {
  const f = extractFeatures([[{ t: 0, type: 'p', n: 20 }, { t: 5, type: 'i', n: 70 }]], { codeLength: 100, starterLength: 0 });
  assert.equal(f.hard.pastedChars, 20);
  assert.equal(f.hard.pasteShare, 0.2);
  assert.equal(f.values['insert.share'].v, 0.7);
});

test('a later sample of the same problem has null coverage and pasteShare', () => {
  const s = taps(Array.from({ length: 40 }, (_, i) => ['KeyA', i * 150, 60]));
  s.push({ t: 99999, type: 'p', n: 160 });
  const f = extractFeatures([s], { codeLength: 220, starterLength: 20, firstSample: false });
  assert.equal(f.hard.coverage, null);
  assert.equal(f.hard.pasteShare, null);
  assert.equal(f.hard.pastedChars, 160);
  assert.equal(f.keystrokes, 40);
});
