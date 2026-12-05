const test = require('node:test');
const assert = require('node:assert/strict');
const { problemAccess } = require('./access');

const base = {
  consent: true, collects: true, isCalibration: false,
  calibrated: true, inSupervisedSession: false, solved: false,
};
const check = (over) => problemAccess({ ...base, ...over });

test('collecting task without consent is locked: noConsent', () => {
  assert.deepEqual(check({ consent: false }), { allowed: false, reason: 'noConsent' });
});

test('calibration task outside a supervised session needs supervision', () => {
  assert.deepEqual(check({ isCalibration: true }), { allowed: false, reason: 'needsSupervision' });
});

test('calibration task inside a supervised session is allowed', () => {
  assert.deepEqual(check({ isCalibration: true, inSupervisedSession: true, calibrated: false }),
    { allowed: true, reason: null });
});

test('collecting task before calibration needs calibration', () => {
  assert.deepEqual(check({ calibrated: false }), { allowed: false, reason: 'needsCalibration' });
});

test('collecting task after calibration is allowed', () => {
  assert.deepEqual(check({}), { allowed: true, reason: null });
});

test('already solved stays open during calibration lock', () => {
  assert.deepEqual(check({ calibrated: false, solved: true }), { allowed: true, reason: null });
});

test('non-collecting task open without consent and without calibration', () => {
  assert.deepEqual(check({ collects: false, consent: false, calibrated: false }),
    { allowed: true, reason: null });
});

test('missing consent is reported before supervision', () => {
  assert.deepEqual(check({ consent: false, isCalibration: true }), { allowed: false, reason: 'noConsent' });
});

test('admin is allowed on every locked task', () => {
  for (const over of [{ consent: false }, { isCalibration: true }, { calibrated: false }]) {
    assert.deepEqual(check({ ...over, isAdmin: true }), { allowed: true, reason: null });
  }
});
