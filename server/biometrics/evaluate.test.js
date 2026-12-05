'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate } = require('./evaluate');
const { extractFeatures } = require('./features');
const { buildProfile } = require('./profile');
const { synthSession } = require('./testing/synth');

const OPTS = { codeLength: 600, starterLength: 20 };
const featsOf = (seed, extra = {}) => extractFeatures([synthSession({ seed, keys: 500, ...extra })], OPTS);

function profileFor(extra = {}) {
  const samples = [1, 2, 3, 4].map((seed, i) => ({
    id: seed,
    kind: 'calibration',
    features: featsOf(seed, extra),
    createdAt: new Date(2026, 0, 1, 0, i),
  }));
  return buildProfile(samples);
}

const B = { dwellMs: 100, flightMs: 170, shiftSide: 'right', backspaceRate: 0.1 };

test('A vs A is match', () => {
  const profile = profileFor();
  const r = evaluate(featsOf(99), profile);
  assert.equal(r.verdict, 'match');
  assert.equal(r.score, r.explanation.score);
  assert.equal(r.explanation.threshold, profile.threshold);
  assert.deepEqual(r.explanation.caveats, ['device', 'fatigue', 'injury']);
  assert.equal(r.explanation.confidence.calibrationSamples, profile.calibrationCount);
});

test('B vs A is suspicious with differing features', () => {
  const r = evaluate(featsOf(98, B), profileFor());
  assert.equal(r.verdict, 'suspicious');
  const d = r.explanation.differing;
  assert.ok(d.length >= 5 && d.length <= 8, `differing ${d.length}`);
  assert.ok(d.some((x) => x.name === 'shift.leftShare'));
  for (const x of d) {
    assert.ok(Math.abs(x.z) > 2);
    assert.ok(x.low <= x.high);
  }
  assert.ok(r.explanation.reasons.includes('scoreAboveThreshold'));
  JSON.stringify(r.explanation);
});

test('small sample is insufficient', () => {
  const f = extractFeatures([synthSession({ seed: 5, keys: 120 })], { codeLength: 200, starterLength: 20 });
  assert.equal(f.keystrokes < 300, true);
  const r = evaluate(f, profileFor());
  assert.equal(r.verdict, 'insufficient');
  assert.ok(r.explanation.reasons.includes('insufficientKeystrokes'));
});

test('fully pasted is suspicious without profile', () => {
  const f = { version: 1, keystrokes: 0, values: {}, hard: { coverage: 0, pastedChars: 500, pasteShare: 1 } };
  const r = evaluate(f, null);
  assert.equal(r.verdict, 'suspicious');
  assert.equal(r.explanation.hard[0].key, 'paste');
  assert.ok(r.explanation.reasons.includes('highPaste'));
  assert.equal(r.score, null);
});

test('no profile normal typing is insufficient', () => {
  const r = evaluate(featsOf(7), null);
  assert.equal(r.verdict, 'insufficient');
  assert.ok(r.explanation.reasons.includes('insufficientProfile'));
  assert.equal(r.score, null);
  assert.equal(r.explanation.threshold, null);
  assert.deepEqual(r.explanation.differing, []);
});

test('null coverage and paste share never trigger hard signals', () => {
  const f = { version: 1, keystrokes: 0, values: {}, hard: { coverage: null, pastedChars: 0, pasteShare: null } };
  const r = evaluate(f, null);
  assert.equal(r.verdict, 'insufficient');
  assert.deepEqual(r.explanation.hard, []);
});

test('hard signal with profile still reports differing', () => {
  const f = { ...featsOf(98, B), hard: { coverage: 0.1, pastedChars: 0, pasteShare: 0 } };
  const r = evaluate(f, profileFor());
  assert.equal(r.verdict, 'suspicious');
  assert.equal(r.explanation.hard[0].key, 'coverage');
  assert.ok(r.explanation.reasons.includes('lowCoverage'));
  assert.ok(r.explanation.differing.length > 0);
});

test('profile with enough calibration samples but too few calibration keystrokes is insufficient', () => {
  const profile = { ...profileFor(), calibrationKeystrokes: 600 };
  const r = evaluate(featsOf(99), profile);
  assert.equal(r.verdict, 'insufficient');
  assert.ok(r.explanation.reasons.includes('insufficientProfile'));
});
