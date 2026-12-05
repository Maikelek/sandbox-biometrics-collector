const db = require('../db');
const { randomJoinCode } = require('../security');

const MAX_CODE_ATTEMPTS = 5;


const openSession = async (req, res) => {
  try {
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      const joinCode = randomJoinCode();
      const clash = await db.execute(
        'SELECT id FROM supervised_sessions WHERE join_code = ? AND closed_at IS NULL', [joinCode]);
      if (clash.length > 0) continue;
      try {
        const result = await db.execute(
          'INSERT INTO supervised_sessions (opened_by, join_code) VALUES (?, ?)',
          [req.session.user.id, joinCode]
        );
        return res.status(201).json({ id: result.insertId, joinCode });
      } catch (err) {
        if (err.code !== 'ER_DUP_ENTRY') throw err;
        const open = await db.execute('SELECT id FROM supervised_sessions WHERE closed_at IS NULL LIMIT 1');
        return res.status(409).json({ message: 'A supervised session is already open', id: open[0] ? open[0].id : null });
      }
    }
    res.status(500).json({ message: 'Could not generate a join code' });
  } catch (err) {
    console.error('openSession failed:', err);
    res.status(500).json({ message: 'Database error' });
  }
};

const closeSession = async (req, res) => {
  try {
    const result = await db.execute(
      'UPDATE supervised_sessions SET closed_at = CURRENT_TIMESTAMP WHERE id = ? AND closed_at IS NULL',
      [req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Open session not found' });
    }
    res.json({ message: 'Session closed' });
  } catch (err) {
    console.error('closeSession failed:', err);
    res.status(500).json({ message: 'Database error' });
  }
};

const getActiveSession = async (req, res) => {
  try {
    const sessions = await db.execute(
      'SELECT id, join_code, opened_at FROM supervised_sessions WHERE closed_at IS NULL ORDER BY id DESC LIMIT 1');
    if (sessions.length === 0) return res.json(null);

    const session = sessions[0];
    const rows = await db.execute(
      `SELECT p.user_id, u.user_name, p.joined_at, p.removed
       FROM supervised_participants p JOIN users u ON u.user_id = p.user_id
       WHERE p.session_id = ? ORDER BY p.joined_at, p.user_id`,
      [session.id]
    );
    res.json({
      id: session.id,
      joinCode: session.join_code,
      openedAt: session.opened_at,
      participants: rows.map((r) => ({
        userId: r.user_id,
        name: r.user_name,
        joinedAt: r.joined_at,
        removed: r.removed,
      })),
    });
  } catch (err) {
    console.error('getActiveSession failed:', err);
    res.status(500).json({ message: 'Database error' });
  }
};

const removeParticipant = async (req, res) => {
  try {
    const result = await db.execute(
      `UPDATE supervised_participants p JOIN supervised_sessions s ON s.id = p.session_id
       SET p.removed = 1
       WHERE p.session_id = ? AND p.user_id = ? AND s.closed_at IS NULL`,
      [req.params.id, req.params.userId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Participant not found' });
    }
    res.json({ message: 'Participant removed' });
  } catch (err) {
    console.error('removeParticipant failed:', err);
    res.status(500).json({ message: 'Database error' });
  }
};


const joinSession = async (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  if (!code) return res.status(404).json({ message: 'Invalid or closed code' });

  try {
    const sessions = await db.execute(
      'SELECT id FROM supervised_sessions WHERE join_code = ? AND closed_at IS NULL LIMIT 1', [code]);
    if (sessions.length === 0) {
      return res.status(404).json({ message: 'Invalid or closed code' });
    }
    const sessionId = sessions[0].id;
    const userId = req.session.user.id;

    const existing = await db.execute(
      'SELECT removed FROM supervised_participants WHERE session_id = ? AND user_id = ?', [sessionId, userId]);
    if (existing.length > 0) {
      if (existing[0].removed) return res.status(403).json({ message: 'Removed from this session' });
      return res.json({ sessionId });
    }

    await db.execute(
      'INSERT IGNORE INTO supervised_participants (session_id, user_id) VALUES (?, ?)', [sessionId, userId]);
    res.json({ sessionId });
  } catch (err) {
    console.error('joinSession failed:', err);
    res.status(500).json({ message: 'Database error' });
  }
};

const myStatus = async (req, res) => {
  try {
    const rows = await db.execute(
      `SELECT s.id FROM supervised_sessions s
       JOIN supervised_participants p ON p.session_id = s.id
       WHERE s.closed_at IS NULL AND p.user_id = ? AND p.removed = 0
       ORDER BY s.id DESC LIMIT 1`,
      [req.session.user.id]
    );
    if (rows.length === 0) return res.json({ active: false });
    res.json({ active: true, sessionId: rows[0].id });
  } catch (err) {
    console.error('myStatus failed:', err);
    res.status(500).json({ message: 'Database error' });
  }
};

module.exports = { openSession, closeSession, getActiveSession, removeParticipant, joinSession, myStatus };
