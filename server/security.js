const crypto = require('crypto');
const { JOIN_CODE_LENGTH } = require('./biometrics/constants');

const randomDigits = (length) =>
  Array.from({ length }, () => crypto.randomInt(0, 10)).join('');

const randomAlphanumeric = (length) => {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += characters.charAt(crypto.randomInt(0, characters.length));
  }
  return result;
};

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomJoinCode = (length = JOIN_CODE_LENGTH) => {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += JOIN_CODE_ALPHABET.charAt(crypto.randomInt(0, JOIN_CODE_ALPHABET.length));
  }
  return result;
};

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const BCRYPT_ROUNDS = 10;

const PROBLEM_NAME_REGEX = /^[a-z_][a-z0-9_]{0,49}$/;

const rateLimit = ({ windowMs, max, keyFn = (req) => req.ip, message = 'Too many requests, try again later.' }) => {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, windowMs).unref();

  return (req, res, next) => {
    const key = keyFn(req);
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    if (entry.count > max) {
      res.set('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      return res.status(429).json({ message });
    }
    next();
  };
};

const toPositiveInt = (value, fallback = 1) => {
  const n = parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

module.exports = {
  randomDigits,
  randomAlphanumeric,
  randomJoinCode,
  JOIN_CODE_ALPHABET,
  sha256,
  rateLimit,
  toPositiveInt,
  EMAIL_REGEX,
  MIN_PASSWORD_LENGTH,
  BCRYPT_ROUNDS,
  PROBLEM_NAME_REGEX,
};
