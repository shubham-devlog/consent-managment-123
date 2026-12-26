const crypto = require('crypto');
const express = require('express');
const Consent = require('../models/Consent');
const ConsentWebhookEvent = require('../models/ConsentWebhookEvent');

const router = express.Router();

const EVENT_STATUS = {
  'consent.created': 'created',
  'consent.withdrawn': 'withdrawn',
  'consent.expiry.reminder': 'expiry_reminder',
  'consent.expired': 'expired',
  'consent.granted': 'granted',
  'data.deleted': 'deleted',
};

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left || '');
  const rightBuffer = Buffer.from(right || '');
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function isAuthorized(req) {
  const secret = process.env.DA_WEBHOOK_SECRET;
  if (!secret) {
    console.error('Webhook rejected: DA_WEBHOOK_SECRET is not set');
    return false;
  }
  // DA sends X-DA-Signature: <sha256 of the secret, in hex>.
  const signature = crypto.createHash('sha256').update(secret).digest('hex');
  if (safeEqual((req.get('X-DA-Signature') || '').trim().toLowerCase(), signature)) return true;
  // Alternative: a custom header that carries the plain secret.
  const header = (process.env.DA_WEBHOOK_SECRET_HEADER || 'x-da-webhook-secret').toLowerCase();
  return safeEqual(req.get(header), secret);
}

async function fetchConsent(referenceId) {
  const baseUrl = process.env.DA_SERVER_API_BASE_URL;
  const token = process.env.DA_SERVER_API_TOKEN;
  // DA rejects this lookup without the application secret key, so skip it.
  if (!baseUrl || !token) return null;

  const headers = { Accept: 'application/json', Authorization: `Bearer ${token}` };

  const response = await fetch(
    `${baseUrl.replace(/\/$/, '')}/api/v1/server/consent/${encodeURIComponent(referenceId)}`,
    { headers, signal: AbortSignal.timeout(10000) },
  );
  if (!response.ok) throw new Error(`DA consent lookup failed with HTTP ${response.status}`);
  return response.json();
}

function eventAuditPayload(event, payload) {
  // Avoid retaining unexpected personal data delivered with a deletion notice.
  if (event === 'data.deleted') {
    const { dispatchId, referenceId, transactionId, occurredAt } = payload;
    return { event, dispatchId, referenceId, transactionId, occurredAt };
  }
  return payload;
}

router.post('/', async (req, res) => {
  const { event, dispatchId, referenceId, transactionId, occurredAt, purposes = [], tags = [] } = req.body || {};
  const headerEvent = req.get('X-DA-Event');

  if (!isAuthorized(req)) return res.status(401).json({ message: 'Unauthorized webhook' });
  if (!EVENT_STATUS[event] || !dispatchId || !referenceId || !occurredAt) {
    return res.status(400).json({ message: 'Invalid DA webhook payload' });
  }
  if (headerEvent && headerEvent !== event) {
    return res.status(400).json({ message: 'X-DA-Event does not match payload event' });
  }
  if (Number.isNaN(new Date(occurredAt).getTime())) {
    return res.status(400).json({ message: 'Invalid occurredAt timestamp' });
  }

  if (await ConsentWebhookEvent.exists({ dispatchId })) {
    return res.status(200).json({ received: true, duplicate: true });
  }

  try {
    const eventTime = new Date(occurredAt);
    const currentConsent = await Consent.findOne({ referenceId }).select('lastEventAt');
    if (currentConsent?.lastEventAt > eventTime) {
      await ConsentWebhookEvent.create({
        dispatchId, event, referenceId, transactionId, occurredAt: eventTime,
        headers: { event: headerEvent, dispatchId: req.get('X-DA-Dispatch-ID'), timestamp: req.get('X-DA-Timestamp') },
        payload: eventAuditPayload(event, req.body),
      });
      return res.status(200).json({ received: true, ignored: 'stale_event' });
    }

    const updates = {
      transactionId,
      status: EVENT_STATUS[event],
      processingAllowed: event === 'consent.created' || event === 'consent.granted',
      purposes: Array.isArray(purposes) ? purposes : [],
      tags: Array.isArray(tags) ? tags : [],
      lastEventAt: eventTime,
    };

    // DA instructs us to retrieve the authoritative details after first capture.
    if (event === 'consent.created') {
      const details = await fetchConsent(referenceId);
      if (details) {
        updates.details = details;
        updates.detailsFetchedAt = new Date();
        if (Array.isArray(details.purposes)) updates.purposes = details.purposes;
      }
    }
    const updateOperation = { $set: updates, $setOnInsert: { referenceId } };
    if (event === 'data.deleted') {
      updateOperation.$unset = { details: 1, detailsFetchedAt: 1 };
      updates.purposes = [];
      updates.tags = [];
    }

    await Consent.findOneAndUpdate(
      { referenceId },
      updateOperation,
      { new: true, upsert: true, runValidators: true },
    );
    await ConsentWebhookEvent.create({
      dispatchId, event, referenceId, transactionId, occurredAt: eventTime,
      headers: { event: headerEvent, dispatchId: req.get('X-DA-Dispatch-ID'), timestamp: req.get('X-DA-Timestamp') },
      payload: eventAuditPayload(event, req.body),
    });
    res.status(200).json({ received: true });
  } catch (err) {
    if (err.code === 11000) return res.status(200).json({ received: true, duplicate: true });
    // A non-2xx response lets DA retry when a temporary lookup/database failure occurs.
    console.error('Unable to apply DA webhook event:', err);
    res.status(500).json({ message: 'Unable to apply webhook event' });
  }
});

module.exports = router;
