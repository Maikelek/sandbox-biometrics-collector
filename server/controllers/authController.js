const bcrypt = require("bcryptjs");
const db = require("../db");
const { loadFreshUser } = require("../middleware/protector");

require("dotenv").config();

const INVALID_CREDENTIALS = "Wrong email or password";

const toSessionUser = (row) => ({
    id: row.user_id,
    name: row.user_name,
    email: row.user_email,
    consent: row.user_consent,
    isValid: row.user_isValid,
    isAdmin: row.user_isAdmin,
});

const startSession = (req, user) =>
    new Promise((resolve, reject) => {
        req.session.regenerate((err) => {
            if (err) return reject(err);
            req.session.user = user;
            req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
        });
    });

const validateUser = async (req, res) => {
    const { email, password, validation } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "You must insert email and password" });
    }

    try {
        const results = await db.execute("SELECT * FROM `users` WHERE user_email = ?", [email]);

        if (results.length === 0) {
            return res.status(401).json({ message: INVALID_CREDENTIALS });
        }

        const userRecord = results[0];
        const passwordMatch = await bcrypt.compare(password, userRecord.user_password);
        if (!passwordMatch) {
            return res.status(401).json({ message: INVALID_CREDENTIALS });
        }

        const user = toSessionUser(userRecord);

        if (user.isValid === 1) {
            await startSession(req, user);
            return res.status(200).json({ user });
        }

        if (!validation) {
            return res.status(403).json({ needsValidation: true, message: "Validation code required" });
        }

        const codes = await db.execute(
            "SELECT validation_id FROM `validation_codes` WHERE validation_code = ? AND validation_isUsed = 0 AND validation_forUser = ?",
            [validation, user.id]
        );

        if (codes.length === 0) {
            return res.status(401).json({ needsValidation: true, message: "Wrong validation code!" });
        }

        await db.transaction(async (query) => {
            await query("UPDATE `validation_codes` SET validation_isUsed = 1 WHERE validation_id = ?", [codes[0].validation_id]);
            await query("UPDATE `users` SET user_isValid = 1 WHERE user_id = ?", [user.id]);
        });

        user.isValid = 1;
        await startSession(req, user);
        return res.status(200).json({ user });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Database error" });
    }
};

const sessionExists = async (req, res) => {
    try {
        const user = await loadFreshUser(req);
        res.send({ user });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Database error" });
    }
};

const deleteSession = (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).send({ logout: false, message: "Problem with logging out" });
        }
        res.clearCookie('sbc.sid');
        res.send({ logout: true });
    });
};

const updateConsent = async (req, res) => {
    const { consent } = req.body;
    if (typeof consent !== 'boolean') {
        return res.status(400).json({ message: "Consent must be true or false" });
    }

    try {
        await db.execute(
            "UPDATE users SET user_consent = ?, user_consent_change_date = NOW() WHERE user_id = ?",
            [consent ? 1 : 0, req.session.user.id]
        );
        req.session.user.consent = consent ? 1 : 0;
        return res.status(200).json({ user: req.session.user });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Database error" });
    }
};

module.exports = {
    validateUser,
    sessionExists,
    deleteSession,
    updateConsent
};
