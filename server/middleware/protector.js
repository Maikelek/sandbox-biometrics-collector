const db = require('../db');

const loadFreshUser = async (req) => {
  const sessionUser = req.session.user;
  if (!sessionUser) return null;

  const rows = await db.execute(
    'SELECT user_id, user_name, user_email, user_consent, user_isValid, user_isAdmin FROM users WHERE user_id = ?',
    [sessionUser.id]
  );

  if (rows.length === 0 || rows[0].user_isValid !== 1) {
    await new Promise((resolve) => req.session.destroy(() => resolve()));
    return null;
  }

  const row = rows[0];
  const user = {
    id: row.user_id,
    name: row.user_name,
    email: row.user_email,
    consent: row.user_consent,
    isValid: row.user_isValid,
    isAdmin: row.user_isAdmin,
  };
  req.session.user = user;
  return user;
};

const isAuthenticated = async (req, res, next) => {
  try {
    const user = await loadFreshUser(req);
    if (!user) {
      return res.status(401).json({ message: "You are prohibited from viewing this content" });
    }
    next();
  } catch (err) {
    console.error('Auth check failed:', err);
    res.status(500).json({ message: "Database error" });
  }
};

const isAdmin = async (req, res, next) => {
  try {
    const user = await loadFreshUser(req);
    if (!user) {
      return res.status(401).json({ message: "You are prohibited from viewing this content" });
    }
    if (user.isAdmin !== 1) {
      return res.status(403).json({ message: "You are prohibited from viewing this content" });
    }
    next();
  } catch (err) {
    console.error('Admin check failed:', err);
    res.status(500).json({ message: "Database error" });
  }
};

module.exports = {
  isAuthenticated,
  isAdmin,
  loadFreshUser,
};
