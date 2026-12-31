const router = require('express').Router();
const Order = require('../models/Order');
const { logFailure, verifyConsent } = require('../da-consent');

const CONSENT_REQUIRED = 'Please tick the box and accept the consent notice to continue';
const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

// Place order (public, requires verified DPDP consent)
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, address, items, transactionId } = req.body || {};
    if (!isNonEmptyString(name) || !isNonEmptyString(phone) || !isNonEmptyString(address) || !items?.length) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    if (!isNonEmptyString(transactionId)) {
      return res.status(403).json({ message: CONSENT_REQUIRED });
    }

    const useEmail = isNonEmptyString(email);
    const referenceId = useEmail ? email.trim() : phone.trim();
    const referenceIdFlag = useEmail ? 'email' : 'phone';
    const referenceInfo = useEmail
      ? { email: email.trim(), name: name.trim(), phone: phone.trim() }
      : { phone: phone.trim(), name: name.trim() };
    const purposeId = process.env.DA_ORDER_PURPOSE_ID?.trim() || undefined;

    let result;
    try {
      result = await verifyConsent({
        transactionId: transactionId.trim(),
        referenceId,
        referenceIdFlag,
        referenceInfo,
        purposeId,
      });
    } catch (err) {
      logFailure(err);
      return res.status(503).json({ message: 'Unable to verify consent. Please try again.' });
    }

    if (!result.granted) {
      return res.status(403).json({ message: CONSENT_REQUIRED });
    }

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const order = await Order.create({
      name: name.trim(),
      email: useEmail ? email.trim() : undefined,
      phone: phone.trim(),
      address: address.trim(),
      transactionId: transactionId.trim(),
      items,
      total,
    });
    res.status(201).json({ message: 'Order placed successfully', orderId: order._id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all orders (admin would protect this in production)
router.get('/', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
