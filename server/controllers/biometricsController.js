const db = require("../db");
const { cleanEvent } = require("../biometrics/events");

const MAX_EVENTS = 20000;
const SESSION_ID_REGEX = /^[A-Za-z0-9-]{8,64}$/;
const ALLOWED_LANGUAGES = ['python', 'java', 'c'];

const saveKeystrokes = async (req, res) => {
  const user = req.session.user;
  if (user.consent !== 1) {
    return res.status(403).json({ message: "Biometric consent not given" });
  }

  const { problemId, sessionId, language, events } = req.body || {};

  if (!Number.isInteger(Number(problemId))) {
    return res.status(400).json({ message: "Missing problem ID" });
  }
  if (typeof sessionId !== 'string' || !SESSION_ID_REGEX.test(sessionId)) {
    return res.status(400).json({ message: "Invalid session ID" });
  }
  if (!ALLOWED_LANGUAGES.includes(language)) {
    return res.status(400).json({ message: "Invalid language" });
  }
  if (!Array.isArray(events) || events.length === 0) {
    return res.status(400).json({ message: "No events" });
  }
  if (events.length > MAX_EVENTS) {
    return res.status(413).json({ message: "Too many events in one batch" });
  }

  const clean = [];
  for (const e of events) {
    const event = cleanEvent(e);
    if (!event) return res.status(400).json({ message: "Invalid event" });
    clean.push(event);
  }

  try {
    const problems = await db.execute("SELECT id FROM problems WHERE id = ?", [problemId]);
    if (problems.length === 0) {
      return res.status(404).json({ message: "Problem not found" });
    }

    await db.execute(
      `INSERT INTO keystroke_batches (user_id, problem_id, session_id, language, event_count, events)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [user.id, problemId, sessionId, language, clean.length, JSON.stringify(clean)]
    );
    return res.status(201).json({ saved: clean.length });
  } catch (err) {
    console.error("Error saving keystrokes:", err);
    return res.status(500).json({ message: "Database error" });
  }
};

module.exports = { saveKeystrokes };
