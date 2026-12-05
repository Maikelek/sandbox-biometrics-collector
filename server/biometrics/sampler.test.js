'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { planSample, shouldReplaceRetest } = require('./sampler');
const { NEW_KEYSTROKES_FOR_SAMPLE } = require('./constants');

const keys = (n, t0 = 0) => {
  const events = [];
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 200;
    events.push({ t, type: 'd', code: 'KeyA' }, { t: t + 80, type: 'u', code: 'KeyA' });
  }
  return events;
};

test('late batches belong to the sample', () => {
  const plan = planSample({
    batches: [
      { id: 5, sessionId: 's1', events: keys(100) },
      { id: 6, sessionId: 's1', events: keys(40, 100 * 200) },
    ],
    previousLastBatchId: 4,
    consent: true,
  });
  assert.equal(plan.action, 'evaluate');
  assert.equal(plan.lastBatchId, 6);
  assert.equal(plan.newKeystrokes, 140);
  assert.equal(plan.sessions.length, 1);
  assert.equal(plan.sessions[0].length, 280);
});

test('older batches excluded', () => {
  const plan = planSample({
    batches: [
      { id: 3, sessionId: 'old', events: keys(500) },
      { id: 4, sessionId: 'old', events: keys(500, 200000) },
      { id: 7, sessionId: 'a', events: keys(60) },
      { id: 8, sessionId: 'b', events: keys(30) },
    ],
    previousLastBatchId: 4,
    consent: true,
  });
  assert.equal(plan.action, 'evaluate');
  assert.equal(plan.newKeystrokes, 90);
  assert.equal(plan.lastBatchId, 8);
  assert.equal(plan.sessions.length, 2);
  assert.deepEqual(plan.sessions.map((s) => s.length), [120, 60]);
});

test('no consent skips', () => {
  const plan = planSample({
    batches: [{ id: 1, sessionId: 's1', events: keys(400) }],
    previousLastBatchId: null,
    consent: false,
  });
  assert.equal(plan.action, 'skip');
});

test('under 50 new keystrokes merges', () => {
  const plan = planSample({
    batches: [{ id: 10, sessionId: 's1', events: keys(NEW_KEYSTROKES_FOR_SAMPLE - 1) }],
    previousLastBatchId: 9,
    consent: true,
  });
  assert.equal(plan.action, 'merge');
  assert.equal(plan.newKeystrokes, NEW_KEYSTROKES_FOR_SAMPLE - 1);
});

test('first sample with few keystrokes still evaluates', () => {
  const plan = planSample({
    batches: [{ id: 1, sessionId: 's1', events: keys(10) }],
    previousLastBatchId: null,
    consent: true,
  });
  assert.equal(plan.action, 'evaluate');
  assert.equal(plan.newKeystrokes, 10);
  assert.equal(plan.lastBatchId, 1);
});

test('sessions are sorted by time even when batches arrive out of order', () => {
  const plan = planSample({
    batches: [
      { id: 2, sessionId: 's1', events: [{ t: 500, type: 'd', code: 'KeyB' }] },
      { id: 1, sessionId: 's1', events: [{ t: 100, type: 'd', code: 'KeyA' }] },
    ],
    previousLastBatchId: null,
    consent: true,
  });
  assert.deepEqual(plan.sessions[0].map((e) => e.t), [100, 500]);
});

test('first anchored sample with few keystrokes still evaluates', () => {
  for (const kind of ['calibration', 'retest']) {
    const plan = planSample({
      batches: [{ id: 10, sessionId: 's1', events: keys(5) }],
      previousLastBatchId: 9,
      consent: true,
      anchored: true,
      hasEarlierAnchor: false,
    });
    assert.equal(plan.action, 'evaluate', kind);
    assert.equal(plan.newKeystrokes, 5);
    assert.equal(plan.lastBatchId, 10);
  }
});

test('repeated Run on a calibration task merges into the earlier anchored sample', () => {
  const plan = planSample({
    batches: [{ id: 31, sessionId: 's3', events: keys(NEW_KEYSTROKES_FOR_SAMPLE - 1) }],
    previousLastBatchId: 30,
    consent: true,
    anchored: true,
    hasEarlierAnchor: true,
  });
  assert.equal(plan.action, 'merge');
});

test('repeated Run on a retest merges, enough new typing evaluates', () => {
  const merged = planSample({
    batches: [{ id: 41, sessionId: 's4', events: keys(3) }],
    previousLastBatchId: 40,
    consent: true,
    anchored: true,
    hasEarlierAnchor: true,
  });
  assert.equal(merged.action, 'merge');

  const evaluated = planSample({
    batches: [{ id: 41, sessionId: 's4', events: keys(NEW_KEYSTROKES_FOR_SAMPLE) }],
    previousLastBatchId: 40,
    consent: true,
    anchored: true,
    hasEarlierAnchor: true,
  });
  assert.equal(evaluated.action, 'evaluate');
});

test('solve after a teacher decision is no longer forced: few keystrokes merge', () => {
  const plan = planSample({
    batches: [{ id: 21, sessionId: 's2', events: keys(NEW_KEYSTROKES_FOR_SAMPLE - 10) }],
    previousLastBatchId: 20,
    consent: true,
  });
  assert.equal(plan.action, 'merge');
});

test('no consent skips even for a first anchored sample', () => {
  const plan = planSample({
    batches: [{ id: 1, sessionId: 's1', events: keys(400) }],
    previousLastBatchId: null,
    consent: false,
    anchored: true,
    hasEarlierAnchor: false,
  });
  assert.equal(plan.action, 'skip');
});

test('retest result is never replaced by one with fewer keystrokes', () => {
  assert.equal(shouldReplaceRetest(undefined, 10), true);
  assert.equal(shouldReplaceRetest(null, 10), true);
  assert.equal(shouldReplaceRetest({ keystrokes: 400 }, 120), false);
  assert.equal(shouldReplaceRetest({ keystrokes: 400 }, 400), true);
  assert.equal(shouldReplaceRetest({ keystrokes: 400 }, 600), true);
  assert.equal(shouldReplaceRetest({ explanation: { confidence: { keystrokes: 300 } } }, 200), false);
});
