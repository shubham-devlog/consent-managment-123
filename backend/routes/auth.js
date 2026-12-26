const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { verifyConsent, hasConsent } = require('../da-consent');

const CONSENT_REQUIRED = 'Please give consent to continue';

// Runs a consent check. Returns true only if consent is valid; otherwise sends the response.
async function requireConsent(res, check) {
  try {
    if (await check()) return true;
    res.status(403).json({ message: CONSENT_REQUIRED });
  } catch (err) {
    console.error('Consent check failed:', err.message);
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
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email and password are required' });
    if (await User.findOne({ email })) return res.status(400).json({ message: 'Email already registered' });
    if (!isTransactionId(transactionId)) return res.status(403).json({ message: CONSENT_REQUIRED });
    if (!(await requireConsent(res, async () => (await verifyConsent({ transactionId, email, name })).ok))) return;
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
    const isNewConsent = isTransactionId(transactionId);
    const allowed = await requireConsent(res, async () => (isNewConsent
      ? (await verifyConsent({ transactionId, email: user.email, name: user.name })).ok
      : hasConsent(user.email, process.env.DA_LOGIN_PURPOSE_ID)));
    if (!allowed) return;
    if (isNewConsent && user.transactionId !== transactionId) {
      user.transactionId = transactionId;
      await user.save();
    }
    res.json({ token: generateToken(user), name: user.name, email: user.email, role: user.role });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
