const router = require('express').Router();
const { logFailure, verifyConsent } = require('../da-consent');

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

// POST /api/consent/verify
// Server-side proxy for Digital Anumati POST /api/v1/server/transaction/verify
router.post('/verify', async (req, res) => {
  const {
    transactionId,
    referenceId,
    referenceIdFlag = 'email',
    referenceInfo,
    email,
    name,
    purposeId,
  } = req.body || {};

  const resolvedRefId = isNonEmptyString(referenceId) ? referenceId.trim() : (isNonEmptyString(email) ? email.trim() : '');
  if (!isNonEmptyString(transactionId) || !resolvedRefId) {
    return res.status(400).json({ message: 'transactionId and referenceId (or email) are required' });
  }

  const resolvedInfo = referenceInfo && typeof referenceInfo === 'object'
    ? referenceInfo
    : {
        ...(referenceIdFlag === 'email' ? { email: resolvedRefId } : { [referenceIdFlag]: resolvedRefId }),
        ...(isNonEmptyString(name) ? { name: name.trim() } : {}),
      };

  try {
    const result = await verifyConsent({
      transactionId: transactionId.trim(),
      referenceId: resolvedRefId,
      referenceIdFlag,
      referenceInfo: resolvedInfo,
      purposeId: isNonEmptyString(purposeId) ? purposeId.trim() : undefined,
    });

    if (!result.ok || !result.granted) {
      return res.status(403).json({
        verified: false,
        valid: result.ok,
        granted: result.granted,
        message: 'Consent transaction is invalid, not granted, or already mapped',
      });
    }

    return res.json({
      verified: true,
      valid: true,
      granted: true,
      data: result.data,
    });
  } catch (err) {
    logFailure(err);
    return res.status(503).json({ message: 'Unable to verify consent. Please try again.' });
  }
});

module.exports = router;
