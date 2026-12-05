'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildProfile } = require('./profile');
const { scoreSample } = require('./scoring');
const { extractFeatures } = require('./features');
const { synthSession } = require('./testing/synth');
const { THRESHOLD_FLOOR, RECENT_TASK_SAMPLES, TOP_PAIRS, FEATURE_VERSION } = require('./constants');

const feat = (values, keystrokes = 500) => ({ version: 1, keystrokes, values, hard: {} });
const sample = (id, kind, v, i, extra = {}) => ({
  id,
  kind,
  createdAt: new Date(2026, 0, 1, 0, i),
  features: feat({ dwell: { v, n: 50 }, ...extra }),
});

test('weighted median prefers anchors', () => {
  const p = buildProfile([sample(1, 'calibration', 100, 0), sample(2, 'task', 200, 1)]);
  assert.equal(p.features.dwell.center, 100);
  assert.equal(p.features.dwell.n, 2);
});

test('only last 20 tasks', () => {
  const samples = [];
  for (let i = 0; i < 25; i++) samples.push(sample(i, 'task', 100 + i, i));
  const p = buildProfile(samples);
  assert.ok(p.features.dwell.center >= 114 && p.features.dwell.center <= 115, `center ${p.features.dwell.center}`);
  assert.equal(p.features.dwell.n, RECENT_TASK_SAMPLES);
  assert.equal(p.sampleCount, RECENT_TASK_SAMPLES);
});

test('threshold floor with few samples', () => {
  const p = buildProfile([sample(1, 'calibration', 100, 0), sample(2, 'calibration', 110, 1)]);
  assert.equal(p.threshold, THRESHOLD_FLOOR);
});

test('features need at least two samples', () => {
  const p = buildProfile([
    sample(1, 'calibration', 100, 0, { rare: { v: 5, n: 20 } }),
    sample(2, 'calibration', 110, 1),
  ]);
  assert.ok(p.features.dwell);
  assert.equal(p.features.rare, undefined);
});

test('keeps only TOP_PAIRS flight pairs by summed n', () => {
  const mk = (i) => {
    const extra = {};
    for (let k = 0; k < 40; k++) extra[`flight.pair.P${k}>Q`] = { v: 100 + i, n: k + 1 };
    return sample(i, 'calibration', 100, i, extra);
  };
  const p = buildProfile([mk(0), mk(1), mk(2)]);
  const pairs = Object.keys(p.features).filter((k) => k.startsWith('flight.pair.'));
  assert.equal(pairs.length, TOP_PAIRS);
  assert.ok(pairs.includes('flight.pair.P39>Q'));
  assert.ok(!pairs.includes('flight.pair.P0>Q'));
  assert.ok(p.features.dwell);
});

test('does not mutate samples', () => {
  const samples = [sample(2, 'task', 200, 1), sample(1, 'calibration', 100, 0)];
  const copy = JSON.stringify(samples);
  buildProfile(samples);
  assert.equal(JSON.stringify(samples), copy);
});

test('calibration counters', () => {
  const p = buildProfile([
    { ...sample(1, 'calibration', 100, 0), features: feat({ dwell: { v: 100, n: 50 } }, 400) },
    { ...sample(2, 'calibration', 100, 1), features: feat({ dwell: { v: 100, n: 50 } }, 500) },
    sample(3, 'task', 100, 2),
    sample(4, 'retest', 100, 3),
  ]);
  assert.equal(p.version, FEATURE_VERSION);
  assert.equal(p.calibrationCount, 2);
  assert.equal(p.calibrationKeystrokes, 900);
  assert.equal(p.sampleCount, 4);
});

test('two samples of the same calibration problem count once', () => {
  const p = buildProfile([
    { ...sample(1, 'calibration', 100, 0), problemId: 7, features: feat({ dwell: { v: 100, n: 50 } }, 400) },
    { ...sample(2, 'calibration', 105, 1), problemId: 7, features: feat({ dwell: { v: 105, n: 50 } }, 300) },
    { ...sample(3, 'calibration', 110, 2), problemId: 8, features: feat({ dwell: { v: 110, n: 50 } }, 200) },
  ]);
  assert.equal(p.calibrationCount, 2);
  assert.equal(p.calibrationKeystrokes, 900);
  assert.equal(p.sampleCount, 3);
});

test('leave-one-out threshold separates another student', () => {
  const OPTS = { codeLength: 100, starterLength: 0 };
  const a = [];
  for (let i = 0; i < 10; i++) {
    const features = extractFeatures(
      [synthSession({ seed: 100 + i, keys: 400, dwellMs: 90, flightMs: 150, shiftSide: 'left' })],
      OPTS
    );
    a.push({ id: i, kind: i < 3 ? 'calibration' : 'task', createdAt: new Date(2026, 0, 1, 0, i), features });
  }
  const profile = buildProfile(a);
  assert.ok(profile.threshold >= THRESHOLD_FLOOR);
  assert.ok(Number.isFinite(profile.threshold));

  const b = extractFeatures(
    [synthSession({ seed: 999, keys: 400, dwellMs: 150, flightMs: 300, shiftSide: 'right' })],
    OPTS
  );
  const { score } = scoreSample(b, profile.features);
  assert.ok(score > 1.5 * profile.threshold, `score ${score} threshold ${profile.threshold}`);

  const a2 = extractFeatures([synthSession({ seed: 555, keys: 400, dwellMs: 90, flightMs: 150 })], OPTS);
  assert.ok(scoreSample(a2, profile.features).score < score);
});
