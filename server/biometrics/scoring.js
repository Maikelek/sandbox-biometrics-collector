'use strict';

const { MIN_OBS_PER_FEATURE, Z_CAP } = require('./constants');

function scoreSample(features, profileFeatures) {
  const values = (features && features.values) || {};
  const profile = profileFeatures || {};
  const perFeature = [];

  for (const name of Object.keys(values)) {
    const obs = values[name];
    const p = profile[name];
    if (!p || !obs || !(obs.n >= MIN_OBS_PER_FEATURE)) continue;
    if (!Number.isFinite(obs.v) || !Number.isFinite(p.center)) continue;

    const spread = Math.max(Number.isFinite(p.spread) ? p.spread : 0, 0.05 * Math.abs(p.center), 1e-3);
    const sd = Math.sqrt(spread * spread + (spread / Math.sqrt(obs.n)) ** 2);
    const raw = (obs.v - p.center) / sd;
    const z = Math.max(-Z_CAP, Math.min(Z_CAP, raw));
    perFeature.push({ name, value: obs.v, center: p.center, spread, z, n: obs.n });
  }

  const score = perFeature.length
    ? perFeature.reduce((s, f) => s + Math.abs(f.z), 0) / perFeature.length
    : null;
  return { score, perFeature };
}

module.exports = { scoreSample };
