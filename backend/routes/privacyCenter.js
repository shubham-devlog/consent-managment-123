const express = require('express');
const router = express.Router();
const PrivacyCenter = require('../models/PrivacyCenter');
const { logFailure } = require('../da-consent');

const ALLOWED_PROXY_PREFIXES = [
  'api/v1/sdk/server/',
  'api/v1/server/privacy-center/',
  'api/v1/sdk/web-widget/privacy-center/',
];

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

function isSafeProxyPath(cleanPath) {
  if (!cleanPath) return false;
  if (
    cleanPath.includes('..') ||
    cleanPath.includes('//') ||
    cleanPath.includes('\\') ||
    cleanPath.includes('://') ||
    cleanPath.includes('?') ||
    cleanPath.includes('#') ||
    cleanPath.includes('@') ||
    /[\x00-\x1F\x7F]/.test(cleanPath)
  ) {
    return false;
  }
  return ALLOWED_PROXY_PREFIXES.some((prefix) => cleanPath.startsWith(prefix));
}

// @route   ALL /api/privacy-center/proxy/*
// @desc    Secure server-side proxy for Digital Anumati Privacy Center widget API calls
// @access  Public (keeps DA_API_KEY strictly on the backend)
router.all('/proxy/*', async (req, res) => {
  const cleanPath = String(req.params[0] || '').replace(/^\/+/, '');
  if (!isSafeProxyPath(cleanPath)) {
    return res.status(403).json({ success: false, message: 'Forbidden Privacy Center API path.' });
  }

  const method = String(req.method || 'GET').toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const apiKey = process.env.DA_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({ success: false, message: 'Privacy Center service is not configured.' });
  }

  const base = (process.env.DA_SERVER_API_BASE_URL || 'https://da-uat-cm-api.dev-demo.in').replace(/\/$/, '');
  const qsIndex = req.originalUrl.indexOf('?');
  const queryString = qsIndex !== -1 ? req.originalUrl.slice(qsIndex) : '';
  const upstreamUrl = `${base}/${cleanPath}${queryString}`;

  const headers = {
    'X-API-Key': apiKey,
    Accept: req.get('Accept') || 'application/json',
  };
  if (cleanPath.startsWith('api/v1/server/privacy-center/')) {
    headers['x-secret-key'] = apiKey;
  }

  const fetchOptions = {
    method,
    headers,
    signal: AbortSignal.timeout(20000),
  };

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && req.body && Object.keys(req.body).length > 0) {
    headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(req.body);
  }

  try {
    const upstreamRes = await fetch(upstreamUrl, fetchOptions);
    const contentType = upstreamRes.headers.get('content-type') || 'application/json';
    const text = await upstreamRes.text();
    res
      .status(upstreamRes.status)
      .set('Content-Type', contentType)
      .set('Cache-Control', 'no-store, private')
      .send(text);
  } catch (err) {
    logFailure(Object.assign(err, { step: 'privacy-center-proxy' }));
    res.status(502).json({
      success: false,
      message: 'Unable to reach Privacy Center service. Please try again.',
    });
  }
});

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
