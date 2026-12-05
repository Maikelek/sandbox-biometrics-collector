const express = require('express');
const router = express.Router();
const resetPasswordController = require('../controllers/resetPasswordController');
const { rateLimit } = require('../security');

const requestLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: "Too many reset requests, try again later." });
const resetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15, message: "Too many attempts, try again later." });

router.route("/request")
    .post(requestLimiter, resetPasswordController.requestPasswordReset);

router.route("/reset")
    .post(resetLimiter, resetPasswordController.resetPassword);

module.exports = router;
