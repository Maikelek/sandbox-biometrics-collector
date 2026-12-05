const MAX_INSERT_LENGTH = 100000;

const cleanEvent = (e) => {
  if (!e || typeof e.t !== 'number' || !Number.isFinite(e.t) || e.t < 0) return null;
  const t = Math.round(e.t * 10) / 10;
  if (e.type === 'd' || e.type === 'u') {
    if (typeof e.code !== 'string' || e.code.length === 0 || e.code.length > 32) return null;
    return { t, type: e.type, code: e.code };
  }
  if (e.type === 'p' || e.type === 'i') {
    if (!Number.isInteger(e.n) || e.n < 1 || e.n > MAX_INSERT_LENGTH) return null;
    return { t, type: e.type, n: e.n };
  }
  return null;
};

module.exports = { cleanEvent, MAX_INSERT_LENGTH };
