const express = require('express');
const router = express.Router();

const biometricsController = require('../controllers/biometricsController');
const { isAuthenticated } = require('../middleware/protector');
const { rateLimit } = require('../security');

const biometricsLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    keyFn: (req) => `user:${req.session.user.id}`,
});

router.route("/keystrokes")
    .post(express.json({ limit: '1mb', type: ['application/json', 'text/plain'] }), isAuthenticated, biometricsLimiter, biometricsController.saveKeystrokes);

module.exports = router;
