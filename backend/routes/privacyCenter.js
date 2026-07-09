const express = require('express');
const router = express.Router();
const PrivacyCenter = require('../models/PrivacyCenter');

// @route   GET /api/privacy-center
// @desc    Get privacy center configuration
// @access  Public
router.get('/', async (req, res) => {
  try {
    let config = await PrivacyCenter.findOne();
    if (!config) {
      config = await PrivacyCenter.create({});
    }
    res.json(config);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   PUT /api/privacy-center
// @desc    Update privacy center configuration
// @access  Public (Should ideally be protected for admin only)
router.put('/', async (req, res) => {
  try {
    let config = await PrivacyCenter.findOne();
    if (!config) {
      config = new PrivacyCenter(req.body);
    } else {
      config.set(req.body);
    }
    await config.save();
    res.json(config);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
