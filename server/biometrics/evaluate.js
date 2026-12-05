'use strict';

const {
  MIN_KEYSTROKES,
  MIN_CALIBRATION_SAMPLES,
  MIN_CALIBRATION_KEYSTROKES,
  COVERAGE_MIN,
  PASTE_MAX,
  UNCERTAIN_FACTOR,
} = require('./constants');
const { scoreSample } = require('./scoring');

const DIFFERING_Z = 2;
const MAX_DIFFERING = 8;
const MAX_MATCHING = 5;
const RANGE_SPREADS = 1.5;

function evaluate(features, profile) {
  const f = features || {};
  const hardIn = f.hard || {};
  const keystrokes = Number.isFinite(f.keystrokes) ? f.keystrokes : 0;

  const hard = [];
  const reasons = [];
  if (typeof hardIn.pasteShare === 'number' && hardIn.pasteShare > PASTE_MAX) {
    hard.push({ key: 'paste', value: hardIn.pasteShare, limit: PASTE_MAX });
    reasons.push('highPaste');
  }
  if (typeof hardIn.coverage === 'number' && hardIn.coverage < COVERAGE_MIN) {
    hard.push({ key: 'coverage', value: hardIn.coverage, limit: COVERAGE_MIN });
    reasons.push('lowCoverage');
  }

  let score = null;
  let differing = [];
  let matching = [];
  if (profile) {
    const scored = scoreSample(f, profile.features);
    score = scored.score;
    const range = (e) => {
      const pf = profile.features[e.name];
      return {
        low: pf.center - RANGE_SPREADS * pf.spread,
        high: pf.center + RANGE_SPREADS * pf.spread,
        samples: pf.n,
      };
    };
    const sorted = [...scored.perFeature].sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
    const diffEntries = sorted.filter((e) => Math.abs(e.z) > DIFFERING_Z).slice(0, MAX_DIFFERING);
    differing = diffEntries.map((e) => ({ name: e.name, value: e.value, ...range(e), z: e.z }));
    const taken = new Set(sorted.filter((e) => Math.abs(e.z) > DIFFERING_Z).map((e) => e.name));
    matching = sorted
      .filter((e) => !taken.has(e.name))
      .reverse()
      .slice(0, MAX_MATCHING)
      .map((e) => ({ name: e.name, value: e.value, ...range(e) }));
  }

  const threshold = profile ? profile.threshold : null;
  let verdict;
  if (hard.length) {
    verdict = 'suspicious';
  } else {
    const enoughKeys = keystrokes >= MIN_KEYSTROKES;
    const enoughProfile = !!profile && profile.calibrationCount >= MIN_CALIBRATION_SAMPLES
      && profile.calibrationKeystrokes >= MIN_CALIBRATION_KEYSTROKES;
    if (!enoughKeys || !enoughProfile) {
      verdict = 'insufficient';
      if (!enoughKeys) reasons.push('insufficientKeystrokes');
      if (!enoughProfile) reasons.push('insufficientProfile');
    } else if (score === null) {
      verdict = 'insufficient';
      reasons.push('noComparableFeatures');
    } else if (score <= threshold) {
      verdict = 'match';
      reasons.push('scoreWithinThreshold');
    } else if (score <= UNCERTAIN_FACTOR * threshold) {
      verdict = 'uncertain';
      reasons.push('scoreNearThreshold');
    } else {
      verdict = 'suspicious';
      reasons.push('scoreAboveThreshold');
    }
  }

  return {
    verdict,
    score,
    explanation: {
      threshold,
      score,
      confidence: {
        profileSamples: profile ? profile.sampleCount : 0,
        calibrationSamples: profile ? profile.calibrationCount : 0,
        keystrokes,
      },
      differing,
      matching,
      hard,
      caveats: ['device', 'fatigue', 'injury'],
      reasons,
    },
  };
}

module.exports = { evaluate };
