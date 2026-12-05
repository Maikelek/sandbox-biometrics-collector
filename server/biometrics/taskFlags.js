const resolveTaskFlags = (body, stored) => {
  const out = { collects: stored.collects, isCalibration: stored.isCalibration };
  for (const key of ['collects', 'isCalibration']) {
    if (!(key in body) || body[key] === undefined) continue;
    if (typeof body[key] !== 'boolean') return { error: `${key} must be a boolean` };
    out[key] = body[key];
  }
  if (out.isCalibration) out.collects = true;
  return out;
};

const CREATE_DEFAULTS = { collects: true, isCalibration: false };

module.exports = { resolveTaskFlags, CREATE_DEFAULTS };
