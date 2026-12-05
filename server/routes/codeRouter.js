const express = require('express');
const router = express.Router();
const codeController = require('../controllers/codeController');
const { isAuthenticated } = require('../middleware/protector');
const { rateLimit } = require('../security');

const runLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    keyFn: (req) => `user:${req.session.user.id}`,
    message: "Too many runs, wait a moment.",
});

router.route("/")
    .post(isAuthenticated, runLimiter, codeController.runCode);

module.exports = router;
