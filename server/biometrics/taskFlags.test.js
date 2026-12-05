const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveTaskFlags } = require('./taskFlags');

test('absent keys keep the stored values', () => {
  assert.deepEqual(resolveTaskFlags({}, { collects: false, isCalibration: false }), { collects: false, isCalibration: false });
  assert.deepEqual(resolveTaskFlags({ name: 'x' }, { collects: true, isCalibration: true }), { collects: true, isCalibration: true });
});

test('explicit values override stored ones', () => {
  assert.deepEqual(resolveTaskFlags({ collects: false }, { collects: true, isCalibration: false }), { collects: false, isCalibration: false });
});

test('isCalibration true forces collects, also against the stored row', () => {
  assert.deepEqual(resolveTaskFlags({ isCalibration: true }, { collects: false, isCalibration: false }), { collects: true, isCalibration: true });
  assert.deepEqual(resolveTaskFlags({ collects: false }, { collects: true, isCalibration: true }), { collects: true, isCalibration: true });
});

test('non-boolean values are rejected', () => {
  for (const bad of ['false', 0, 1, null]) {
    assert.deepEqual(resolveTaskFlags({ collects: bad }, { collects: true, isCalibration: false }), { error: 'collects must be a boolean' });
    assert.deepEqual(resolveTaskFlags({ isCalibration: bad }, { collects: true, isCalibration: false }), { error: 'isCalibration must be a boolean' });
  }
});
