'use strict';

const {
  FEATURE_VERSION,
  ANCHOR_WEIGHT,
  RECENT_TASK_SAMPLES,
  TOP_PAIRS,
  THRESHOLD_FLOOR,
  THRESHOLD_PERCENTILE,
} = require('./constants');
const { scoreSample } = require('./scoring');

const PAIR_PREFIX = 'flight.pair.';
const MAD_SCALE = 1.4826;
const MIN_SAMPLES_PER_FEATURE = 2;
const MIN_SAMPLES_FOR_LOO = 3;

function weightedMedian(items) {
  const sorted = items.slice().sort((a, b) => a.v - b.v);
  const total = sorted.reduce((s, x) => s + x.w, 0);
  const half = total / 2;
  let cum = 0;
  for (let i = 0; i < sorted.length; i++) {
    cum += sorted[i].w;
    if (cum > half) return sorted[i].v;
    if (cum === half) return (sorted[i].v + sorted[i + 1].v) / 2;
  }
  return sorted[sorted.length - 1].v;
}

function computeFeatures(entries) {
  const byName = new Map();
  for (const { features, w } of entries) {
    const values = (features && features.values) || {};
    for (const name of Object.keys(values)) {
      const obs = values[name];
      if (!obs || !Number.isFinite(obs.v)) continue;
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push({ v: obs.v, w, n: Number.isFinite(obs.n) ? obs.n : 0 });
    }
  }

  const names = [...byName.keys()].filter((name) => byName.get(name).length >= MIN_SAMPLES_PER_FEATURE);

  const pairs = names
    .filter((name) => name.startsWith(PAIR_PREFIX))
    .map((name) => ({ name, sumN: byName.get(name).reduce((s, x) => s + x.n, 0) }))
    .sort((a, b) => b.sumN - a.sumN || (a.name < b.name ? -1 : 1))
    .slice(0, TOP_PAIRS);
  const keepPairs = new Set(pairs.map((p) => p.name));

  const out = {};
  for (const name of names) {
    if (name.startsWith(PAIR_PREFIX) && !keepPairs.has(name)) continue;
    const items = byName.get(name);
    const center = weightedMedian(items);
    const mad = weightedMedian(items.map((x) => ({ v: Math.abs(x.v - center), w: x.w })));
    out[name] = { center, spread: mad * MAD_SCALE, n: items.length };
  }
  return out;
}

function weightedSet(samples) {
  const anchors = samples.filter((s) => s.kind === 'calibration' || s.kind === 'retest');
  const tasks = samples
    .filter((s) => s.kind === 'task')
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-RECENT_TASK_SAMPLES);
  return [
    ...anchors.map((s) => ({ sample: s, w: ANCHOR_WEIGHT })),
    ...tasks.map((s) => ({ sample: s, w: 1 })),
  ];
}

function percentile(sortedAsc, p) {
  const rank = Math.max(1, Math.ceil(p * sortedAsc.length));
  return sortedAsc[Math.min(rank, sortedAsc.length) - 1];
}

function computeThreshold(set) {
  if (set.length < MIN_SAMPLES_FOR_LOO) return THRESHOLD_FLOOR;
  const scores = [];
  for (let i = 0; i < set.length; i++) {
    const others = set.filter((_, j) => j !== i).map((e) => ({ features: e.sample.features, w: e.w }));
    const { score } = scoreSample(set[i].sample.features, computeFeatures(others));
    if (score !== null && Number.isFinite(score)) scores.push(score);
  }
  if (!scores.length) return THRESHOLD_FLOOR;
  scores.sort((a, b) => a - b);
  return Math.max(THRESHOLD_FLOOR, percentile(scores, THRESHOLD_PERCENTILE));
}

function buildProfile(samples) {
  const set = weightedSet(samples || []);
  const calibration = set.filter((e) => e.sample.kind === 'calibration');
  return {
    version: FEATURE_VERSION,
    features: computeFeatures(set.map((e) => ({ features: e.sample.features, w: e.w }))),
    threshold: computeThreshold(set),
    sampleCount: set.length,
    calibrationCount: new Set(calibration.map((e) => (
      e.sample.problemId !== undefined && e.sample.problemId !== null ? `p${e.sample.problemId}` : `s${e.sample.id}`
    ))).size,
    calibrationKeystrokes: calibration.reduce((s, e) => s + ((e.sample.features && e.sample.features.keystrokes) || 0), 0),
  };
}

module.exports = { buildProfile };
