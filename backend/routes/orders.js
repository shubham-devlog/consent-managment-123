const router = require('express').Router();
const Order = require('../models/Order');

// Place order (public)
router.post('/', async (req, res) => {
  try {
    const { name, phone, address, items } = req.body;
    if (!name || !phone || !address || !items?.length) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const order = await Order.create({ name, phone, address, items, total });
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
