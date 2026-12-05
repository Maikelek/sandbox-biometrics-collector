'use strict';

const db = require('../db');
const { planSample, shouldReplaceRetest } = require('./sampler');
const { extractFeatures } = require('./features');
const { evaluate } = require('./evaluate');
const { loadProfile, recomputeProfile, parseJson } = require('./profileStore');
const { loadAccessContext } = require('./accessContext');
const { FEATURE_VERSION, PROCESS_DELAY_MS, PROCESS_TICK_MS } = require('./constants');

const MAX_ATTEMPTS = 3;
const PROCESS_DELAY_S = Math.round(PROCESS_DELAY_MS / 1000);

async function recordSolve({ userId, problemId, code, starterCode }) {
  const ctx = await loadAccessContext(userId);
  if (!ctx.consent || ctx.isAdmin) return;

  const problems = await db.execute('SELECT is_calibration FROM problems WHERE id = ?', [problemId]);
  if (!problems.length) return;

  let kind = 'task';
  let retestForReviewId = null;
  if (ctx.activeSessionId !== null) {
    const reviews = await db.execute(
      `SELECT r.id FROM typing_reviews r
       JOIN typing_samples s ON s.id = r.sample_id
       WHERE s.user_id = ? AND r.status = 'retest_pending' AND r.retest_problem_id = ?
       ORDER BY r.id DESC LIMIT 1`,
      [userId, problemId]
    );
    if (reviews.length) {
      kind = 'retest';
      retestForReviewId = reviews[0].id;
    }
  }
  if (kind === 'task' && problems[0].is_calibration) kind = 'calibration';

  await db.execute(
    `INSERT INTO typing_samples
       (user_id, problem_id, kind, supervised_session_id, retest_for_review_id, language,
        feature_version, code_length, starter_length, status)
     VALUES (?, ?, ?, ?, ?, 'python', ?, ?, ?, 'pending')`,
    [
      userId, problemId, kind,
      kind === 'task' ? null : ctx.activeSessionId,
      retestForReviewId, FEATURE_VERSION,
      typeof code === 'string' ? code.length : 0,
      typeof starterCode === 'string' ? starterCode.length : 0,
    ]
  );
}

async function processSample(sampleId) {
  return db.transaction(async (query) => {
    const samples = await query(
      "SELECT * FROM typing_samples WHERE id = ? AND status = 'pending' FOR UPDATE", [sampleId]);
    if (!samples.length) return false;
    const sample = samples[0];

    const users = await query('SELECT user_consent FROM users WHERE user_id = ?', [sample.user_id]);
    const consent = Boolean(users[0] && users[0].user_consent);

    const previous = await query(
      `SELECT last_batch_id FROM typing_samples
       WHERE user_id = ? AND problem_id = ? AND status = 'done' AND id < ?
       ORDER BY id DESC LIMIT 1`,
      [sample.user_id, sample.problem_id, sample.id]
    );
    const previousLastBatchId = previous.length && previous[0].last_batch_id !== null
      ? Number(previous[0].last_batch_id) : null;

    const batchRows = await query(
      `SELECT id, session_id, events FROM keystroke_batches
       WHERE user_id = ? AND problem_id = ? AND (? IS NULL OR id > ?)
         AND created_at <= DATE_ADD(?, INTERVAL ? SECOND)
       ORDER BY id`,
      [sample.user_id, sample.problem_id, previousLastBatchId, previousLastBatchId,
        sample.created_at, PROCESS_DELAY_S]
    );
    const batches = batchRows.map((b) => ({
      id: Number(b.id),
      sessionId: b.session_id,
      events: parseJson(b.events) || [],
    }));

    const anchored = sample.kind === 'calibration' || sample.kind === 'retest';
    let hasEarlierAnchor = false;
    if (anchored) {
      const earlier = await query(
        `SELECT 1 FROM typing_samples
         WHERE user_id = ? AND problem_id = ? AND supervised_session_id <=> ?
           AND kind IN ('calibration', 'retest') AND status = 'done' AND id < ?
         LIMIT 1`,
        [sample.user_id, sample.problem_id, sample.supervised_session_id, sample.id]
      );
      hasEarlierAnchor = earlier.length > 0;
    }

    const plan = planSample({ batches, previousLastBatchId, consent, anchored, hasEarlierAnchor });
    if (plan.action !== 'evaluate') {
      await query("UPDATE typing_samples SET status = 'skipped' WHERE id = ?", [sample.id]);
      return true;
    }

    const features = extractFeatures(plan.sessions, {
      codeLength: sample.code_length,
      starterLength: sample.starter_length,
      firstSample: previous.length === 0,
    });
    const profileBefore = await loadProfile(query, sample.user_id);
    const result = evaluate(features, profileBefore);
    const inProfile = anchored || result.verdict === 'match';

    await query(
      `UPDATE typing_samples
       SET status = 'done', features = ?, keystroke_count = ?, last_batch_id = ?, in_profile = ?
       WHERE id = ?`,
      [JSON.stringify(features), features.keystrokes, plan.lastBatchId, inProfile ? 1 : 0, sample.id]
    );

    if (sample.kind === 'retest' && sample.retest_for_review_id !== null) {
      const reviews = await query(
        'SELECT explanation FROM typing_reviews WHERE id = ? FOR UPDATE', [sample.retest_for_review_id]);
      const explanation = reviews.length ? (parseJson(reviews[0].explanation) || {}) : null;
      if (explanation && shouldReplaceRetest(explanation.retest, features.keystrokes)) {
        explanation.retest = {
          sampleId: sample.id,
          keystrokes: features.keystrokes,
          verdict: result.verdict,
          score: result.score,
          explanation: result.explanation,
        };
        await query('UPDATE typing_reviews SET explanation = ? WHERE id = ?',
          [JSON.stringify(explanation), sample.retest_for_review_id]);
      }
    } else if (!anchored && (result.verdict === 'uncertain' || result.verdict === 'suspicious')) {
      await query(
        `INSERT INTO typing_reviews (sample_id, score, verdict, explanation, status)
         VALUES (?, ?, ?, ?, 'open')`,
        [sample.id, result.score, result.verdict, JSON.stringify(result.explanation)]
      );
    }

    if (inProfile) await recomputeProfile(query, sample.user_id);
    return true;
  });
}

const failures = new Map();

async function processPending(now = new Date()) {
  const delayS = PROCESS_DELAY_S - Math.round((now.getTime() - Date.now()) / 1000);
  const pending = await db.execute(
    `SELECT id FROM typing_samples
     WHERE status = 'pending' AND created_at <= NOW() - INTERVAL ? SECOND
     ORDER BY created_at, id`,
    [delayS]
  );

  let processed = 0;
  for (const { id } of pending) {
    try {
      if (await processSample(id)) processed += 1;
      failures.delete(id);
    } catch (err) {
      const attempts = (failures.get(id) || 0) + 1;
      console.error(`Typing sample ${id} failed (attempt ${attempts}/${MAX_ATTEMPTS}):`, err);
      if (attempts < MAX_ATTEMPTS) {
        failures.set(id, attempts);
        continue;
      }
      failures.delete(id);
      try {
        await db.execute("UPDATE typing_samples SET status = 'skipped' WHERE id = ? AND status = 'pending'", [id]);
        console.error(`Typing sample ${id} marked skipped after ${attempts} failed attempts`);
      } catch (markErr) {
        console.error(`Typing sample ${id} could not be marked skipped:`, markErr);
      }
    }
  }
  return processed;
}

let timer = null;
let running = false;

function startWorker() {
  if (timer) return;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await processPending(new Date());
    } catch (err) {
      console.error('Typing sample worker pass failed:', err);
    } finally {
      running = false;
    }
  };
  timer = setInterval(tick, PROCESS_TICK_MS);
  timer.unref();
  tick();
}

module.exports = { recordSolve, processPending, startWorker };
