const problemAccess = ({ isAdmin = false, consent, collects, isCalibration, calibrated, inSupervisedSession, solved }) => {
  if (isAdmin) return { allowed: true, reason: null };
  if (collects && !consent) return { allowed: false, reason: 'noConsent' };
  if (isCalibration && !inSupervisedSession) return { allowed: false, reason: 'needsSupervision' };
  if (collects && !isCalibration && !calibrated && !solved) return { allowed: false, reason: 'needsCalibration' };
  return { allowed: true, reason: null };
};

module.exports = { problemAccess };
