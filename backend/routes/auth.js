const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { purposeFromEnv, verifyConsent, hasConsent } = require('../da-consent');

const CONSENT_REQUIRED = 'Please tick the box and accept the consent notice to continue';

// Runs a consent check. Returns true only if consent is valid; otherwise sends the response.
async function requireConsent(res, check) {
  try {
    if (await check()) return true;
    res.status(403).json({ message: CONSENT_REQUIRED });
  } catch (err) {
    // Node includes the header value in some fetch errors, so never log the key.
    const key = process.env.DA_API_KEY;
    const reason = key ? err.message.replaceAll(key, '[hidden]') : err.message;
    console.error(`Consent check failed: ${reason}`);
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
      const purposeId = purposeFromEnv('DA_REGISTER_PURPOSE_ID');
      return (await verifyConsent({ transactionId, email, name })).ok && hasConsent(email, purposeId);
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
      const purposeId = purposeFromEnv('DA_LOGIN_PURPOSE_ID');
      if (isTransactionId(transactionId)) {
        linked = (await verifyConsent({ transactionId, email: user.email, name: user.name })).ok;
      }
      // Always decides the login: the purpose is optional in the notice and can be unticked.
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
