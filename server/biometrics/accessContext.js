const db = require('../db');
const { problemAccess } = require('./access');
const { MIN_CALIBRATION_SAMPLES, MIN_CALIBRATION_KEYSTROKES } = require('./constants');

const loadAccessContext = async (userId) => {
  const [users, profiles, sessions, solved] = await Promise.all([
    db.execute('SELECT user_consent, user_isAdmin FROM users WHERE user_id = ?', [userId]),
    db.execute('SELECT calibration_count, calibration_keystrokes FROM typing_profiles WHERE user_id = ?', [userId]),
    db.execute(
      `SELECT s.id FROM supervised_sessions s
       JOIN supervised_participants p ON p.session_id = s.id
       WHERE s.closed_at IS NULL AND p.user_id = ? AND p.removed = 0
       ORDER BY s.id DESC LIMIT 1`,
      [userId]
    ),
    db.execute("SELECT problem_id FROM user_problem_status WHERE user_id = ? AND status = 'Solved'", [userId]),
  ]);

  const profile = profiles[0] || { calibration_count: 0, calibration_keystrokes: 0 };
  return {
    consent: Boolean(users[0] && users[0].user_consent),
    isAdmin: Boolean(users[0] && users[0].user_isAdmin),
    calibrationCount: profile.calibration_count,
    calibrationKeystrokes: profile.calibration_keystrokes,
    calibrated: profile.calibration_count >= MIN_CALIBRATION_SAMPLES
      && profile.calibration_keystrokes >= MIN_CALIBRATION_KEYSTROKES,
    activeSessionId: sessions[0] ? sessions[0].id : null,
    solvedIds: new Set(solved.map((r) => r.problem_id)),
  };
};

const accessForProblem = (ctx, problem) => problemAccess({
  isAdmin: ctx.isAdmin,
  consent: ctx.consent,
  collects: Boolean(problem.collects_biometrics),
  isCalibration: Boolean(problem.is_calibration),
  calibrated: ctx.calibrated,
  inSupervisedSession: ctx.activeSessionId !== null,
  solved: ctx.solvedIds.has(problem.id),
});

module.exports = { loadAccessContext, accessForProblem };
