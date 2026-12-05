'use strict';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `Key${c}`);
const SYMBOLS = ['Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma', 'Period'];

function synthSession({
  seed = 1,
  keys = 200,
  dwellMs = 90,
  flightMs = 150,
  jitter = 0.2,
  shiftSide = 'left',
  backspaceRate = 0.05,
  rolloverRate = 0.1,
  pastes = [],
} = {}) {
  const rnd = mulberry32(seed);
  const vary = (base) => Math.max(5, base * (1 + (rnd() * 2 - 1) * jitter));
  const events = [];
  let t = 0;

  const tap = (code, rollover) => {
    const dwell = vary(dwellMs);
    events.push({ t: Math.round(t), type: 'd', code }, { t: Math.round(t + dwell), type: 'u', code });
    t += rollover ? dwell * 0.5 : Math.max(dwell + 5, vary(flightMs));
  };

  for (let i = 0; i < keys; i++) {
    const r = rnd();
    const rollover = rnd() < rolloverRate;
    if (rnd() < backspaceRate) {
      tap('Backspace', false);
      if (rnd() < 0.4) tap('Backspace', false);
    }
    if (r < 0.7) {
      if (rnd() < 0.1) {
        const side = shiftSide === 'both' ? (rnd() < 0.5 ? 'Left' : 'Right') : shiftSide === 'right' ? 'Right' : 'Left';
        tap(`Shift${side}`, true);
      }
      tap(LETTERS[Math.floor(rnd() * LETTERS.length)], rollover);
    } else if (r < 0.85) tap('Space', rollover);
    else if (r < 0.9) tap('Enter', false);
    else if (r < 0.95) tap(`Digit${Math.floor(rnd() * 10)}`, rollover);
    else tap(SYMBOLS[Math.floor(rnd() * SYMBOLS.length)], rollover);
  }

  for (const n of pastes) {
    t += vary(flightMs);
    events.push({ t: Math.round(t), type: 'p', n });
  }
  return events.sort((a, b) => a.t - b.t);
}

module.exports = { synthSession, mulberry32 };
