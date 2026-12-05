const test = require('node:test');
const assert = require('node:assert/strict');
const { randomJoinCode, JOIN_CODE_ALPHABET } = require('./security');
const { JOIN_CODE_LENGTH } = require('./biometrics/constants');

test('join code alphabet and length', () => {
  const allowed = new Set(JOIN_CODE_ALPHABET);
  for (let i = 0; i < 1000; i++) {
    const code = randomJoinCode();
    assert.equal(code.length, JOIN_CODE_LENGTH);
    for (const ch of code) assert.ok(allowed.has(ch), `unexpected character ${ch}`);
  }
});
