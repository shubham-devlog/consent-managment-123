// Real webhook route, with stubbed database calls and a fake DA server.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const express = require('express');
const Consent = require('../models/Consent');
const Event = require('../models/ConsentWebhookEvent');

const SECRET = 'test-secret';
const signature = crypto.createHash('sha256').update(SECRET).digest('hex');
let server, da, writes, lookups;

before(async () => {
  Event.exists = async () => null;
  Event.create = async () => {};
  Consent.findOne = () => ({ select: async () => null });
  Consent.findOneAndUpdate = async (_, update) => { writes.push(update.$set); };
  const app = express().use(express.json()).use('/', require('../routes/daWebhooks'));
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  const daApp = express().use((req, res) => { lookups.push(req.get('Authorization')); res.json({ found: true }); });
  await new Promise((resolve) => { da = daApp.listen(0, '127.0.0.1', resolve); });
});
after(() => { server.close(); da.close(); });
beforeEach(() => {
  writes = []; lookups = [];
  process.env.DA_WEBHOOK_SECRET = SECRET;
  process.env.DA_SERVER_API_BASE_URL = `http://127.0.0.1:${da.address().port}`;
  delete process.env.DA_WEBHOOK_SECRET_HEADER;
  delete process.env.DA_SERVER_API_TOKEN;
});
const send = async (headers) => (await fetch(`http://127.0.0.1:${server.address().port}/`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify({ event: 'consent.created', dispatchId: 'd1', referenceId: 'test@example.com', occurredAt: '2026-01-01T00:00:00Z' }),
})).status;

test('accepts the SHA-256 signature in either letter case', async () => {
  assert.equal(await send({ 'X-DA-Signature': signature }), 200);
  assert.equal(await send({ 'X-DA-Signature': signature.toUpperCase() }), 200);
  assert.equal(writes.length, 2);
});
test('accepts the plain secret in the custom header', async () => {
  assert.equal(await send({ 'x-da-webhook-secret': SECRET }), 200);
});
test('rejects a missing or wrong signature', async () => {
  assert.equal(await send({}), 401);
  assert.equal(await send({ 'X-DA-Signature': 'a'.repeat(64) }), 401);
  assert.equal(await send({ 'X-DA-Signature': SECRET }), 401);
  assert.equal(writes.length, 0);
});
test('rejects everything when the secret is not set', async () => {
  const emptyHash = crypto.createHash('sha256').update('').digest('hex');
  for (const setup of [() => { delete process.env.DA_WEBHOOK_SECRET; }, () => { process.env.DA_WEBHOOK_SECRET = ''; }]) {
    setup();
    for (const value of [signature, emptyHash]) assert.equal(await send({ 'X-DA-Signature': value }), 401);
    assert.equal(await send({}), 401);
  }
  assert.equal(writes.length, 0);
});
test('looks up consent details only when the secret key is set', async () => {
  await send({ 'X-DA-Signature': signature });
  assert.equal(lookups.length, 0);
  process.env.DA_SERVER_API_TOKEN = 'da_sk_test';
  assert.equal(await send({ 'X-DA-Signature': signature }), 200);
  assert.deepEqual(lookups, ['Bearer da_sk_test']);
  assert.deepEqual(writes[1].details, { found: true });
});
