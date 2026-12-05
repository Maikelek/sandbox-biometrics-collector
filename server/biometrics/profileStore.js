'use strict';

const { buildProfile } = require('./profile');
const { FEATURE_VERSION } = require('./constants');

const parseJson = (text) => {
  if (text === null || text === undefined) return null;
  try { return JSON.parse(text); } catch { return null; }
};

async function loadProfile(conn, userId) {
  const rows = await conn(
    'SELECT profile FROM typing_profiles WHERE user_id = ? AND feature_version = ?',
    [userId, FEATURE_VERSION]
  );
  return rows.length ? parseJson(rows[0].profile) : null;
}

async function recomputeProfile(conn, userId) {
  const rows = await conn(
    `SELECT id, problem_id, kind, features, created_at FROM typing_samples
     WHERE user_id = ? AND in_profile = 1 AND status = 'done'
       AND feature_version = ? AND features IS NOT NULL
     ORDER BY id`,
    [userId, FEATURE_VERSION]
  );
  const samples = rows
    .map((r) => ({ id: r.id, problemId: r.problem_id, kind: r.kind, features: parseJson(r.features), createdAt: r.created_at }))
    .filter((s) => s.features);
  const profile = buildProfile(samples);

  await conn(
    `INSERT INTO typing_profiles
       (user_id, feature_version, profile, threshold, sample_count, calibration_count, calibration_keystrokes)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       feature_version = VALUES(feature_version), profile = VALUES(profile), threshold = VALUES(threshold),
       sample_count = VALUES(sample_count), calibration_count = VALUES(calibration_count),
       calibration_keystrokes = VALUES(calibration_keystrokes)`,
    [
      userId, FEATURE_VERSION, JSON.stringify(profile), profile.threshold,
      profile.sampleCount, profile.calibrationCount, profile.calibrationKeystrokes,
    ]
  );
  return profile;
}

module.exports = { loadProfile, recomputeProfile, parseJson };
