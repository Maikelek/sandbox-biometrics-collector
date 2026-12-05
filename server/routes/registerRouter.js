const express = require('express');
const router = express.Router();
const registerController = require('../controllers/registerController');
const { rateLimit } = require('../security');

const registerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: "Too many registrations, try again later." });

router.route("/")
    .post(registerLimiter, registerController.userRegister);

module.exports = router;
