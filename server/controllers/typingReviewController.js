const db = require('../db');
const { toPositiveInt } = require('../security');
const { recomputeProfile, parseJson } = require('../biometrics/profileStore');
const { MIN_CALIBRATION_SAMPLES, MIN_CALIBRATION_KEYSTROKES } = require('../biometrics/constants');

const PAGE_SIZE = 20;
const MAX_NOTE_LENGTH = 2000;
const STATUSES = ['open', 'retest_pending', 'closed'];
const DECISIONS = ['confirmed_own', 'retest', 'other'];
const ORDER_BY = {
  score: "r.verdict = 'suspicious' DESC, r.score IS NULL DESC, r.score DESC, s.created_at DESC, r.id DESC",
  date: 's.created_at DESC, r.id DESC',
};

const dbError = (res, label) => (err) => {
  console.error(`${label} failed:`, err);
  res.status(500).json({ message: 'Database error' });
};

const normalizeNote = (note) => {
  if (note === undefined || note === null || note === '') return { value: null };
  if (typeof note !== 'string' || note.length > MAX_NOTE_LENGTH) return { error: 'Invalid note' };
  return { value: note };
};

const appendHistory = (conn, reviewId, decision, note, retestProblemId, decidedBy) => conn(
  `INSERT INTO typing_review_decisions (review_id, decision, note, retest_problem_id, decided_by)
   VALUES (?, ?, ?, ?, ?)`,
  [reviewId, decision, note, retestProblemId, decidedBy]
);

const getReviews = async (req, res) => {
  const status = req.query.status === undefined ? 'open' : req.query.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' });
  const sort = req.query.sort === undefined ? 'score' : req.query.sort;
  if (!Object.prototype.hasOwnProperty.call(ORDER_BY, sort)) return res.status(400).json({ message: 'Invalid sort' });
  const page = toPositiveInt(req.query.page);

  try {
    const [{ total }] = await db.execute(
      'SELECT COUNT(*) AS total FROM typing_reviews WHERE status = ?', [status]);
    const rows = await db.execute(
      `SELECT r.id, r.verdict, r.score, r.status, r.explanation, s.created_at,
              s.user_id, u.user_name, s.problem_id, p.name AS problem_name
       FROM typing_reviews r
       JOIN typing_samples s ON s.id = r.sample_id
       JOIN users u ON u.user_id = s.user_id
       JOIN problems p ON p.id = s.problem_id
       WHERE r.status = ?
       ORDER BY ${ORDER_BY[sort]}
       LIMIT ? OFFSET ?`,
      [status, PAGE_SIZE, (page - 1) * PAGE_SIZE]
    );
    res.json({
      total,
      reviews: rows.map((r) => {
        const explanation = parseJson(r.explanation);
        return {
          id: r.id,
          user: { id: r.user_id, name: r.user_name },
          problem: { id: r.problem_id, name: r.problem_name },
          verdict: r.verdict,
          score: r.score,
          threshold: explanation ? explanation.threshold ?? null : null,
          createdAt: r.created_at,
          status: r.status,
          hasRetest: Boolean(explanation && explanation.retest),
        };
      }),
    });
  } catch (err) {
    dbError(res, 'getReviews')(err);
  }
};

const getReview = async (req, res) => {
  try {
    const rows = await db.execute(
      `SELECT r.id, r.verdict, r.score, r.explanation, r.status, r.decision, r.note,
              r.retest_problem_id, r.decided_at, r.decided_by, d.user_name AS decided_by_name,
              s.created_at, s.kind, s.keystroke_count, s.user_id, u.user_name,
              s.problem_id, p.name AS problem_name, rp.name AS retest_problem_name
       FROM typing_reviews r
       JOIN typing_samples s ON s.id = r.sample_id
       JOIN users u ON u.user_id = s.user_id
       JOIN problems p ON p.id = s.problem_id
       LEFT JOIN users d ON d.user_id = r.decided_by
       LEFT JOIN problems rp ON rp.id = r.retest_problem_id
       WHERE r.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Review not found' });
    const r = rows[0];
    const explanation = parseJson(r.explanation);
    const history = await db.execute(
      `SELECT h.id, h.decision, h.note, h.decided_at, h.decided_by, u.user_name AS decided_by_name,
              h.retest_problem_id, p.name AS retest_problem_name
       FROM typing_review_decisions h
       LEFT JOIN users u ON u.user_id = h.decided_by
       LEFT JOIN problems p ON p.id = h.retest_problem_id
       WHERE h.review_id = ?
       ORDER BY h.decided_at, h.id`,
      [r.id]
    );

    res.json({
      id: r.id,
      user: { id: r.user_id, name: r.user_name },
      problem: { id: r.problem_id, name: r.problem_name },
      verdict: r.verdict,
      score: r.score,
      threshold: explanation ? explanation.threshold ?? null : null,
      createdAt: r.created_at,
      status: r.status,
      keystrokes: r.keystroke_count,
      explanation,
      decision: r.decision,
      note: r.note,
      decidedAt: r.decided_at,
      decidedBy: r.decided_by ? { id: r.decided_by, name: r.decided_by_name } : null,
      retestProblem: r.retest_problem_id ? { id: r.retest_problem_id, name: r.retest_problem_name } : null,
      history: history.map((h) => ({
        id: h.id,
        decision: h.decision,
        note: h.note,
        decidedAt: h.decided_at,
        decidedBy: h.decided_by ? { id: h.decided_by, name: h.decided_by_name } : null,
        retestProblem: h.retest_problem_id ? { id: h.retest_problem_id, name: h.retest_problem_name } : null,
      })),
      profileSummary: await profileSummary(db.execute, r.user_id),
    });
  } catch (err) {
    dbError(res, 'getReview')(err);
  }
};

const decideReview = async (req, res) => {
  const { decision } = req.body || {};
  if (!DECISIONS.includes(decision)) return res.status(400).json({ message: 'Invalid decision' });
  const note = normalizeNote(req.body.note);
  if (note.error) return res.status(400).json({ message: note.error });

  let retestProblemId = null;
  if (decision === 'retest') {
    retestProblemId = Number(req.body.retestProblemId);
    if (!Number.isInteger(retestProblemId) || retestProblemId <= 0) {
      return res.status(400).json({ message: 'retestProblemId is required' });
    }
  }

  try {
    const outcome = await db.transaction(async (conn) => {
      const reviews = await conn(
        `SELECT r.id, r.status, r.sample_id, s.user_id
         FROM typing_reviews r JOIN typing_samples s ON s.id = r.sample_id
         WHERE r.id = ? FOR UPDATE`,
        [req.params.id]
      );
      if (reviews.length === 0) return { code: 404, message: 'Review not found' };
      const review = reviews[0];
      if (review.status === 'closed') return { code: 409, message: 'Review is already closed' };

      if (decision === 'retest') {
        const problems = await conn('SELECT id FROM problems WHERE id = ?', [retestProblemId]);
        if (problems.length === 0) return { code: 400, message: 'Retest problem not found' };
      }

      const status = decision === 'retest' ? 'retest_pending' : 'closed';
      await conn(
        `UPDATE typing_reviews
         SET status = ?, decision = ?, note = ?, retest_problem_id = ?, decided_by = ?, decided_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [status, decision, note.value, retestProblemId, req.session.user.id, review.id]
      );
      await appendHistory(conn, review.id, decision, note.value, retestProblemId, req.session.user.id);

      if (decision === 'confirmed_own') {
        await conn('UPDATE typing_samples SET in_profile = 1 WHERE id = ?', [review.sample_id]);
        await recomputeProfile(conn, review.user_id);
      }
      return { code: 200, status };
    });

    if (outcome.code !== 200) return res.status(outcome.code).json({ message: outcome.message });
    res.json({ status: outcome.status });
  } catch (err) {
    dbError(res, 'decideReview')(err);
  }
};

const closeReview = async (req, res) => {
  const note = normalizeNote(req.body && req.body.note);
  if (note.error) return res.status(400).json({ message: note.error });

  try {
    const outcome = await db.transaction(async (conn) => {
      const reviews = await conn('SELECT id, status FROM typing_reviews WHERE id = ? FOR UPDATE', [req.params.id]);
      if (reviews.length === 0) return { code: 404, message: 'Review not found' };
      if (reviews[0].status !== 'retest_pending') return { code: 409, message: 'Review is not waiting for a retest' };

      await conn(
        `UPDATE typing_reviews
         SET status = 'closed', note = COALESCE(?, note), decided_by = ?, decided_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [note.value, req.session.user.id, reviews[0].id]
      );
      await appendHistory(conn, reviews[0].id, 'closed', note.value, null, req.session.user.id);
      return { code: 200 };
    });
    if (outcome.code !== 200) return res.status(outcome.code).json({ message: outcome.message });
    res.json({ status: 'closed' });
  } catch (err) {
    dbError(res, 'closeReview')(err);
  }
};

async function profileSummary(conn, userId) {
  const rows = await conn(
    `SELECT sample_count, calibration_count, calibration_keystrokes, updated_at
     FROM typing_profiles WHERE user_id = ?`,
    [userId]
  );
  const p = rows[0];
  const calibrationCount = p ? p.calibration_count : 0;
  const calibrationKeystrokes = p ? p.calibration_keystrokes : 0;
  return {
    sampleCount: p ? p.sample_count : 0,
    calibrationCount,
    calibrationKeystrokes,
    calibrated: calibrationCount >= MIN_CALIBRATION_SAMPLES && calibrationKeystrokes >= MIN_CALIBRATION_KEYSTROKES,
    updatedAt: p ? p.updated_at : null,
  };
}

const getUserProfile = async (req, res) => {
  try {
    const users = await db.execute('SELECT user_id FROM users WHERE user_id = ?', [req.params.id]);
    if (users.length === 0) return res.status(404).json({ message: 'User not found' });
    res.json(await profileSummary(db.execute, users[0].user_id));
  } catch (err) {
    dbError(res, 'getUserProfile')(err);
  }
};

const deleteUserProfile = async (req, res) => {
  try {
    const found = await db.transaction(async (conn) => {
      const users = await conn('SELECT user_id FROM users WHERE user_id = ?', [req.params.id]);
      if (users.length === 0) return false;
      const userId = users[0].user_id;
      await conn(
        `DELETE r FROM typing_reviews r JOIN typing_samples s ON s.id = r.sample_id WHERE s.user_id = ?`, [userId]);
      await conn('DELETE FROM typing_samples WHERE user_id = ?', [userId]);
      await conn('DELETE FROM typing_profiles WHERE user_id = ?', [userId]);
      await conn('DELETE FROM keystroke_batches WHERE user_id = ?', [userId]);
      return true;
    });
    if (!found) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'Typing data deleted' });
  } catch (err) {
    dbError(res, 'deleteUserProfile')(err);
  }
};

module.exports = { getReviews, getReview, decideReview, closeReview, getUserProfile, deleteUserProfile };
