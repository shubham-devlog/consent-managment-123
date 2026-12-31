const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { logFailure, requireEnv, verifyConsent, hasConsent } = require('../da-consent');

const CONSENT_REQUIRED = 'Please tick the box and accept the consent notice to continue';

// Runs a consent check. Returns true only if consent is valid; otherwise sends the response.
async function requireConsent(res, check) {
  try {
    if (await check()) return true;
    res.status(403).json({ message: CONSENT_REQUIRED });
  } catch (err) {
    logFailure(err);
    res.status(503).json({ message: 'Unable to verify consent. Please try again.' });
  }
  return false;
}

const isTransactionId = (value) => typeof value === 'string' && value.length > 0;

const generateToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, transactionId } = req.body;
    if (![name, email, password].every((v) => typeof v === 'string' && v.trim())) return res.status(400).json({ message: 'Name, email and password are required' });
    if (await User.findOne({ email })) return res.status(400).json({ message: 'Email already registered' });
    if (!isTransactionId(transactionId)) return res.status(403).json({ message: CONSENT_REQUIRED });
    const allowed = await requireConsent(res, async () => {
      // Read first, so a missing setting fails before the transaction is linked.
      const purposeId = requireEnv('DA_REGISTER_PURPOSE_ID');
      return (await verifyConsent({ transactionId, email, name, purposeId })).granted;
    });
    if (!allowed) return;
    const user = await User.create({ name, email, password, transactionId });
    res.status(201).json({ token: generateToken(user), name: user.name, email: user.email, role: user.role });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password, transactionId } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    let linked = false;
    const allowed = await requireConsent(res, async () => {
      const purposeId = requireEnv('DA_LOGIN_PURPOSE_ID');
      if (isTransactionId(transactionId)) {
        const result = await verifyConsent({ transactionId, email: user.email, name: user.name, purposeId });
        linked = result.ok;
        if (result.granted) return true;
      }
      // No new grant for this purpose, so look for consent the user gave earlier.
      return hasConsent(user.email, purposeId);
    });
    if (!allowed) return;
    if (linked && user.transactionId !== transactionId) {
      user.transactionId = transactionId;
      await user.save();
    }
    res.json({ token: generateToken(user), name: user.name, email: user.email, role: user.role });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
