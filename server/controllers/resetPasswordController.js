const db = require("../db");
const bcrypt = require("bcryptjs");
const emailSender = require("../mailer");
const { randomDigits, sha256, MIN_PASSWORD_LENGTH, BCRYPT_ROUNDS } = require("../security");

const CODE_TTL_MINUTES = 15;
const MAX_ATTEMPTS = 5;
const GENERIC_SENT = "If email exists, reset code sent";
const INVALID_CODE = "Invalid or expired reset code";

const requestPasswordReset = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: "Email is required" });
  }

  try {
    const users = await db.execute("SELECT user_id FROM users WHERE user_email = ?", [email]);
    if (users.length === 0) {
      return res.status(200).json({ message: GENERIC_SENT });
    }

    const resetCode = randomDigits(6);

    await db.transaction(async (query) => {
      await query("UPDATE password_resets SET is_used = 1 WHERE email = ? AND is_used = 0", [email]);
      await query(
        "INSERT INTO password_resets (email, reset_code, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))",
        [email, sha256(resetCode), CODE_TTL_MINUTES]
      );
    });

    emailSender(email, 'Sandbox Biometrics Collector - Password Reset', `This is your verification code: ${resetCode}.\nIt is valid for ${CODE_TTL_MINUTES} minutes. Enter it and change your password. \n\nAdmin and Developer of SBC website`);

    return res.status(200).json({ message: GENERIC_SENT });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Database error" });
  }
};

const resetPassword = async (req, res) => {
  const { email, resetCode, newPassword, confirmPassword } = req.body;

  if (!email || !resetCode || !newPassword || !confirmPassword) {
    return res.status(400).json({ message: "All fields are required" });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ message: "Passwords do not match" });
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ message: "Password must have 6+ chars" });
  }

  try {
    const rows = await db.execute(
      `SELECT reset_id, reset_code, attempts FROM password_resets
       WHERE email = ? AND is_used = 0 AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: INVALID_CODE });
    }

    const record = rows[0];

    if (record.reset_code !== sha256(String(resetCode).trim())) {
      const attempts = record.attempts + 1;
      await db.execute(
        "UPDATE password_resets SET attempts = ?, is_used = IF(? >= ?, 1, is_used) WHERE reset_id = ?",
        [attempts, attempts, MAX_ATTEMPTS, record.reset_id]
      );
      return res.status(401).json({ message: INVALID_CODE });
    }

    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    await db.transaction(async (query) => {
      await query("UPDATE users SET user_password = ? WHERE user_email = ?", [hashedPassword, email]);
      await query("UPDATE password_resets SET is_used = 1 WHERE email = ?", [email]);
    });

    return res.status(200).json({ message: "Password updated successfully" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Database error" });
  }
};

module.exports = {
  requestPasswordReset,
  resetPassword,
};
