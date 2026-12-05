const express = require('express');
const router = express.Router();
const supervisionController = require('../controllers/supervisionController');
const { isAuthenticated } = require('../middleware/protector');
const { rateLimit } = require('../security');

const joinLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    keyFn: (req) => `user:${req.session.user.id}`,
    message: 'Too many attempts, try again in a minute.',
});

router.route("/join")
    .post(isAuthenticated, joinLimiter, supervisionController.joinSession);

router.route("/me")
    .get(isAuthenticated, supervisionController.myStatus);

module.exports = router;
