const db = require("../db");
const bcrypt = require("bcryptjs");
const { EMAIL_REGEX, MIN_PASSWORD_LENGTH, BCRYPT_ROUNDS, toPositiveInt } = require("../security");

const isFlag = (v) => v === 0 || v === 1;

const validateUserPayload = ({ user_name, user_email, user_isAdmin, user_isValid, user_consent, user_password }, passwordRequired) => {
  if (typeof user_name !== 'string' || !user_name.trim() || user_name.length > 70) return "Invalid name";
  if (typeof user_email !== 'string' || !EMAIL_REGEX.test(user_email)) return "Invalid email";
  if (!isFlag(user_isAdmin) || !isFlag(user_isValid) || !isFlag(user_consent)) return "Flags must be 0 or 1";
  if (passwordRequired && !user_password) return "Password is required";
  if (user_password && String(user_password).length < MIN_PASSWORD_LENGTH) return "Password must have 6+ chars";
  return null;
};

const getAllUsers = (req, res) => {
  const page = toPositiveInt(req.query.page);
  const limit = 8;
  const offset = (page - 1) * limit;

  const usersQuery = `
    SELECT
      users.user_id AS id,
      users.user_name AS name,
      users.user_isAdmin AS isAdmin
    FROM users
    LIMIT ? OFFSET ?;
  `;

  const countQuery = `
    SELECT COUNT(DISTINCT users.user_id) AS total
    FROM users;
  `;

  db.query(usersQuery, [limit, offset], (err, usersResult) => {
    if (err) {
      console.error("Error loading users:", err);
      return res.status(500).json({ message: "Database error" });
    }

    db.query(countQuery, (err, countResult) => {
      if (err) {
        console.error("Error loading user count:", err);
        return res.status(500).json({ message: "Database error" });
      }

      const total = countResult[0].total;

      res.status(200).json({
        users: usersResult,
        total,
      });
    });
  });
};

const getUserById = (req, res) => {
  const userId = req.params.id;

  if (!userId) {
    return res.status(400).json({ message: "Missing user ID" });
  }

  const query = `
    SELECT user_id, user_name, user_email, user_consent, user_consent_change_date,
           user_registration_date, user_isValid, user_isAdmin
    FROM users WHERE user_id = ?`;

  db.query(query, [userId], (err, result) => {
    if (err) {
      console.error("Error fetching user:", err);
      return res.status(500).json({ message: "Database error" });
    }

    if (result.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json(result[0]);
  });
};

const addUser = async (req, res) => {
  const {
    user_name,
    user_email,
    user_isAdmin,
    user_isValid,
    user_consent,
    user_password,
  } = req.body;

  const invalid = validateUserPayload(req.body, true);
  if (invalid) {
    return res.status(400).json({ message: invalid });
  }

  try {
    const hashedPassword = await bcrypt.hash(user_password, BCRYPT_ROUNDS);

    const sql = `
      INSERT INTO users (
        user_name,
        user_email,
        user_password,
        user_isAdmin,
        user_isValid,
        user_consent,
        user_registration_date,
        user_consent_change_date
      ) VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW());
    `;

    const params = [
      user_name,
      user_email,
      hashedPassword,
      user_isAdmin,
      user_isValid,
      user_consent
    ];

    db.query(sql, params, (err, result) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ message: "Email is already used" });
        }
        console.error("Error adding user:", err);
        return res.status(500).json({ message: "Database error during insert" });
      }

      res.status(201).json({ message: "User created successfully", userId: result.insertId });
    });

  } catch (err) {
    console.error("Error hashing password:", err);
    res.status(500).json({ message: "Server error during password hashing" });
  }
};

const updateUser = async (req, res) => {
  const userId = parseInt(req.params.id);
  if (!userId) return res.status(400).json({ message: "Missing or invalid user ID" });

  const {
    user_name,
    user_email,
    user_isAdmin,
    user_isValid,
    user_consent,
    user_password
  } = req.body;

  const invalid = validateUserPayload(req.body, false);
  if (invalid) {
    return res.status(400).json({ message: invalid });
  }

  if (userId === req.session.user.id && (user_isAdmin !== 1 || user_isValid !== 1)) {
    return res.status(400).json({ message: "You cannot remove your own admin rights or validation" });
  }

  const updates = [];
  const params = [];

  updates.push("user_name = ?");
  params.push(user_name);
  updates.push("user_email = ?");
  params.push(user_email);

  updates.push("user_isAdmin = ?");
  params.push(user_isAdmin);
  updates.push("user_isValid = ?");
  params.push(user_isValid);

  updates.push("user_consent_change_date = IF(user_consent <> ?, NOW(), user_consent_change_date)");
  params.push(user_consent);
  updates.push("user_consent = ?");
  params.push(user_consent);

  if (user_password) {
    const hashed = await bcrypt.hash(user_password, BCRYPT_ROUNDS);
    updates.push("user_password = ?");
    params.push(hashed);
  }

  const sql = `
    UPDATE users
    SET ${updates.join(", ")}
    WHERE user_id = ?;
  `;
  params.push(userId);

  db.query(sql, params, (err, result) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: "Email is already used" });
      }
      console.error("Error updating user:", err);
      return res.status(500).json({ message: "Database error during update" });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({ message: "User updated successfully" });
  });
};



const deleteUser = (req, res) => {
  const userId = parseInt(req.body.id, 10);

  if (!userId) {
    return res.status(400).json({ message: "Missing user ID" });
  }

  if (userId === req.session.user.id) {
    return res.status(400).json({ message: "You cannot delete your own account" });
  }

  const deleteUserStatusQuery = `
    DELETE FROM user_problem_status WHERE user_id = ?;
  `;

  const deleteUserQuery = `
    DELETE FROM users WHERE user_id = ?;
  `;

  db.query(deleteUserStatusQuery, [userId], (err1) => {
    if (err1) {
      console.error("Error deleting user_problem_status:", err1);
      return res.status(500).json({ message: "Error deleting user_problem_status" });
    }

    db.query(deleteUserQuery, [userId], (err2) => {
      if (err2) {
        console.error("Error deleting user:", err2);
        return res.status(500).json({ message: "Error deleting user" });
      }

      res.status(200).json({ message: "User deleted successfully" });
    });
  });
};

module.exports = {
    getAllUsers,
    getUserById,
    addUser,
    updateUser,
    deleteUser
  };
  
