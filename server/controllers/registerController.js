const bcrypt = require("bcryptjs");
const db = require("../db");
const emailSender = require("../mailer");
const { randomAlphanumeric, EMAIL_REGEX, MIN_PASSWORD_LENGTH, BCRYPT_ROUNDS } = require("../security");

const userRegister = async (req, res) => {
  const { name, email, password, passwordRepeat, biometricConsent } = req.body;

  if (!name || !String(name).trim()) return res.status(400).json({ message: "Insert nick !" });
  if (String(name).length > 70) return res.status(400).json({ message: "Nick is too long !" });
  if (!email) return res.status(400).json({ message: "Insert email !" });
  if (!EMAIL_REGEX.test(email)) return res.status(400).json({ message: "Wrong email format !" });
  if (!password || !passwordRepeat) return res.status(400).json({ message: "Insert password !" });
  if (password.length < MIN_PASSWORD_LENGTH) return res.status(400).json({ message: "Password must have 6+ chars" });
  if (password !== passwordRepeat) return res.status(400).json({ message: "Passwords are not matching !" });
  if (biometricConsent !== true) return res.status(400).json({ message: "You must agree with biometric consent !" });

  try {
    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const code = randomAlphanumeric(12);

    await db.transaction(async (query) => {
      const result = await query(
        'INSERT INTO users (`user_name`, `user_email`, `user_password`, `user_consent`, `user_consent_change_date`, `user_registration_date`, `user_isValid`) VALUES (?, ?, ?, 1, NOW(), NOW(), 0)',
        [String(name).trim(), email, hashedPassword]
      );
      await query(
        'INSERT INTO validation_codes (`validation_code`, `validation_isUsed`, `validation_forUser`) VALUES (?, 0, ?)',
        [code, result.insertId]
      );
    });

    const sent = await emailSender(email, 'Sandbox Biometrics Collector - Email Validation', `Hi ${name}! Your account has been succesfully registered.\nThis is your verification code: ${code}. You will be prompted to enter it during your first login. \n\nAdmin and Developer of SBC website`);
    if (!sent) {
      return res.status(502).json({ message: "Account created, but the validation email could not be sent. Contact the administrator." });
    }
    return res.status(200).json();
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: "Email is already used !" });
    }
    console.error(error);
    return res.status(500).json({ message: "Error during registration." });
  }
};

module.exports = {
    userRegister
};
