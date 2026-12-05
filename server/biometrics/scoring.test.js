'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreSample } = require('./scoring');
const { Z_CAP } = require('./constants');

const feats = (values) => ({ version: 1, keystrokes: 500, values, hard: {} });

test('same distribution scores low', () => {
  const profile = { dwell: { center: 80, spread: 10, n: 100 }, flight: { center: 120, spread: 20, n: 100 } };
  const { score, perFeature } = scoreSample(
    feats({ dwell: { v: 80, n: 50 }, flight: { v: 120, n: 50 } }),
    profile
  );
  assert.equal(perFeature.length, 2);
  assert.ok(score < 1, `score ${score}`);
});

test('shifted dwell scores high', () => {
  const { score, perFeature } = scoreSample(
    feats({ dwell: { v: 160, n: 50 } }),
    { dwell: { center: 80, spread: 10, n: 100 } }
  );
  assert.ok(perFeature[0].z > 0);
  assert.ok(score > 3, `score ${score}`);
});

test('z is capped at Z_CAP', () => {
  const { perFeature, score } = scoreSample(
    feats({ dwell: { v: 100000, n: 50 } }),
    { dwell: { center: 80, spread: 10, n: 100 } }
  );
  assert.equal(perFeature[0].z, Z_CAP);
  assert.equal(score, Z_CAP);
});

test('zero spread is finite', () => {
  const { score, perFeature } = scoreSample(
    feats({ shiftL: { v: 0, n: 20 } }),
    { shiftL: { center: 1, spread: 0, n: 100 } }
  );
  assert.ok(Number.isFinite(score));
  assert.ok(Number.isFinite(perFeature[0].z));
});

test('few observations ignored', () => {
  const { perFeature } = scoreSample(
    feats({ dwell: { v: 80, n: 4 }, flight: { v: 120, n: 5 } }),
    { dwell: { center: 80, spread: 10, n: 100 }, flight: { center: 120, spread: 20, n: 100 } }
  );
  assert.deepEqual(perFeature.map((f) => f.name), ['flight']);
});

test('no overlap returns null', () => {
  const r = scoreSample(
    feats({ dwell: { v: 80, n: 50 } }),
    { flight: { center: 120, spread: 20, n: 100 } }
  );
  assert.equal(r.score, null);
  assert.deepEqual(r.perFeature, []);
});
