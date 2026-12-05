const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { isAuthenticated } = require('../middleware/protector');
const { rateLimit } = require('../security');

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: "Too many login attempts, try again later." });

router.route("/")
    .post(loginLimiter, authController.validateUser)
    .get(authController.sessionExists)
    .delete(authController.deleteSession);

router.route("/consent")
    .put(isAuthenticated, authController.updateConsent);

module.exports = router;
