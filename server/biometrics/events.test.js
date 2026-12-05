const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanEvent } = require('./events');

test('key events need a code', () => {
  assert.deepEqual(cleanEvent({ t: 1.04, type: 'd', code: 'KeyA' }), { t: 1, type: 'd', code: 'KeyA' });
  assert.equal(cleanEvent({ t: 1, type: 'u' }), null);
});

test('paste and insert need n in 1..100000 and drop code and text', () => {
  assert.deepEqual(cleanEvent({ t: 5, type: 'p', n: 120, code: 'KeyA', text: 'secret' }), { t: 5, type: 'p', n: 120 });
  assert.deepEqual(cleanEvent({ t: 5, type: 'i', n: 100000 }), { t: 5, type: 'i', n: 100000 });
  for (const n of [0, -1, 100001, 1.5, '5', undefined, NaN]) {
    assert.equal(cleanEvent({ t: 5, type: 'p', n }), null, String(n));
  }
});

test('unknown types and bad times are rejected', () => {
  assert.equal(cleanEvent({ t: 1, type: 'x', code: 'KeyA' }), null);
  assert.equal(cleanEvent({ t: -1, type: 'p', n: 3 }), null);
  assert.equal(cleanEvent(null), null);
});
