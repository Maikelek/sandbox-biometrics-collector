'use strict';

const { NEW_KEYSTROKES_FOR_SAMPLE } = require('./constants');

function planSample({ batches, previousLastBatchId, consent, anchored = false, hasEarlierAnchor = false }) {
  const fresh = (batches || [])
    .filter((b) => previousLastBatchId === null || previousLastBatchId === undefined || b.id > previousLastBatchId)
    .sort((a, b) => a.id - b.id);

  const bySession = new Map();
  let lastBatchId = previousLastBatchId === undefined ? null : previousLastBatchId;
  let newKeystrokes = 0;
  for (const batch of fresh) {
    if (!bySession.has(batch.sessionId)) bySession.set(batch.sessionId, []);
    const events = Array.isArray(batch.events) ? batch.events : [];
    bySession.get(batch.sessionId).push(...events);
    for (const e of events) if (e && e.type === 'd') newKeystrokes += 1;
    lastBatchId = batch.id;
  }
  const sessions = [...bySession.values()].map((events) => events.slice().sort((a, b) => a.t - b.t));

  const hasPrevious = previousLastBatchId !== null && previousLastBatchId !== undefined;
  const canMerge = anchored ? hasEarlierAnchor : hasPrevious;
  let action = 'evaluate';
  if (!consent) action = 'skip';
  else if (canMerge && newKeystrokes < NEW_KEYSTROKES_FOR_SAMPLE) action = 'merge';

  return { action, sessions, lastBatchId, newKeystrokes };
}

const storedRetestKeystrokes = (retest) => {
  if (!retest) return null;
  if (Number.isFinite(retest.keystrokes)) return retest.keystrokes;
  const k = retest.explanation && retest.explanation.confidence && retest.explanation.confidence.keystrokes;
  return Number.isFinite(k) ? k : null;
};

function shouldReplaceRetest(storedRetest, keystrokes) {
  const stored = storedRetestKeystrokes(storedRetest);
  return stored === null || keystrokes >= stored;
}

module.exports = { planSample, shouldReplaceRetest };
