// Tests for POST /api/consent/verify and POST /api/orders DPDP consent verification.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');

let da, app, base, Order, calls, verifyReply, createdOrder;
const VERIFY = '/api/v1/server/transaction/verify';
const ok = (data) => ({ status: 200, body: { data } });
const ORDER_PURPOSE_ID = 'purpose-order';
const MAPPED = { status: 400, body: { success: false, message: 'Transaction already mapped' } };
const NOT_FOUND = { status: 404, body: { success: false, message: 'Transaction not found', errors: [] } };

const listen = (handler) => new Promise((resolve) => {
  const server = http.createServer(handler).listen(0, '127.0.0.1', () => resolve(server));
});
const url = (server) => `http://127.0.0.1:${server.address().port}`;

before(async () => {
  da = await listen((req, res) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      calls.push({
        method: req.method,
        path: req.url,
        key: req.headers['x-api-key'],
        body: raw ? JSON.parse(raw) : undefined,
      });
      res.writeHead(verifyReply.status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(verifyReply.body));
    });
  });
  process.env.DA_SERVER_API_BASE_URL = url(da);
  Order = require('../models/Order');
  Order.create = async (data) => { createdOrder = data; return { _id: 'order-123', ...data }; };
  const api = express()
    .use(express.json())
    .use('/api/consent', require('../routes/consent'))
    .use('/api/orders', require('../routes/orders'))
    .use('/api/privacy-center', require('../routes/privacyCenter'));
  app = await listen(api);
  base = url(app);
});

after(() => { da.closeAllConnections(); da.close(); app.close(); });

beforeEach(() => {
  process.env.DA_API_KEY = 'test-key';
  delete process.env.DA_ORDER_PURPOSE_ID;
  calls = [];
  createdOrder = undefined;
  verifyReply = ok({ verified: true, valid: true, overallStatus: 'granted', purposes: { [ORDER_PURPOSE_ID]: 'granted' } });
});

const post = async (path, body) => {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

test('POST /api/consent/verify forwards exact DA verify payload and returns 200', async () => {
  const r = await post('/api/consent/verify', {
    transactionId: '29e0c8e2-103c-46cd-853c-776e7ffc7538',
    referenceId: 'dhirajbarku123@gmail.com',
    referenceIdFlag: 'email',
    referenceInfo: { email: 'dhirajbarku123@gmail.com', name: 'Test User' },
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.verified, true);
  assert.equal(r.body.granted, true);
  assert.deepEqual(calls, [{
    method: 'POST',
    path: VERIFY,
    key: 'test-key',
    body: {
      transactionId: '29e0c8e2-103c-46cd-853c-776e7ffc7538',
      referenceId: 'dhirajbarku123@gmail.com',
      referenceIdFlag: 'email',
      referenceInfo: { email: 'dhirajbarku123@gmail.com', name: 'Test User' },
    },
  }]);
});

test('POST /api/consent/verify validates required fields: 400', async () => {
  assert.equal((await post('/api/consent/verify', { referenceId: 'a@b.com' })).status, 400);
  assert.equal((await post('/api/consent/verify', { transactionId: 'tx1' })).status, 400);
  assert.equal(calls.length, 0);
});

test('POST /api/consent/verify returns 403 for invalid, mapped, or unknown transactions', async () => {
  for (const reply of [ok({ valid: false, overallStatus: 'denied' }), MAPPED, NOT_FOUND]) {
    verifyReply = reply;
    const r = await post('/api/consent/verify', { transactionId: 'tx1', email: 'a@b.com', name: 'A' });
    assert.equal(r.status, 403);
    assert.equal(r.body.verified, false);
  }
});

test('POST /api/consent/verify returns 503 on DA upstream error', async (t) => {
  t.mock.method(console, 'error', () => {});
  verifyReply = { status: 500, body: { message: 'DA down' } };
  const r = await post('/api/consent/verify', { transactionId: 'tx1', email: 'a@b.com' });
  assert.equal(r.status, 503);
});

test('POST /api/orders verifies consent with email and saves transactionId', async () => {
  const r = await post('/api/orders', {
    name: 'Test User',
    email: 'dhirajbarku123@gmail.com',
    phone: '9876543210',
    address: '42 Hydration Lane',
    transactionId: 'tx-order-1',
    items: [{ product: 'p1', name: 'Bottle', price: 299, quantity: 2 }],
  });
  assert.equal(r.status, 201);
  assert.equal(createdOrder.transactionId, 'tx-order-1');
  assert.equal(createdOrder.email, 'dhirajbarku123@gmail.com');
  assert.equal(createdOrder.total, 598);
  assert.deepEqual(calls[0].body, {
    transactionId: 'tx-order-1',
    referenceId: 'dhirajbarku123@gmail.com',
    referenceIdFlag: 'email',
    referenceInfo: { email: 'dhirajbarku123@gmail.com', name: 'Test User', phone: '9876543210' },
  });
});

test('POST /api/orders falls back to phone referenceId when email is omitted', async () => {
  const r = await post('/api/orders', {
    name: 'Test User',
    phone: '9876543210',
    address: '42 Hydration Lane',
    transactionId: 'tx-order-2',
    items: [{ product: 'p1', name: 'Bottle', price: 299, quantity: 1 }],
  });
  assert.equal(r.status, 201);
  assert.deepEqual(calls[0].body, {
    transactionId: 'tx-order-2',
    referenceId: '9876543210',
    referenceIdFlag: 'phone',
    referenceInfo: { phone: '9876543210', name: 'Test User' },
  });
});

test('POST /api/orders rejects missing transactionId with 403 without calling DA', async () => {
  const r = await post('/api/orders', {
    name: 'Test User',
    email: 'a@b.com',
    phone: '9876543210',
    address: '42 Hydration Lane',
    items: [{ product: 'p1', name: 'Bottle', price: 299, quantity: 1 }],
  });
  assert.equal(r.status, 403);
  assert.equal(createdOrder, undefined);
  assert.equal(calls.length, 0);
});

test('POST /api/orders enforces DA_ORDER_PURPOSE_ID when configured', async () => {
  process.env.DA_ORDER_PURPOSE_ID = ORDER_PURPOSE_ID;
  verifyReply = ok({ valid: true, overallStatus: 'granted', purposes: { [ORDER_PURPOSE_ID]: 'denied' } });
  const denied = await post('/api/orders', {
    name: 'Test User',
    email: 'a@b.com',
    phone: '9876543210',
    address: '42 Hydration Lane',
    transactionId: 'tx-order-3',
    items: [{ product: 'p1', name: 'Bottle', price: 299, quantity: 1 }],
  });
  assert.equal(denied.status, 403);
  assert.equal(createdOrder, undefined);
});

test('GET /api/privacy-center/proxy forwards allowed DA path with X-API-Key and query string', async () => {
  verifyReply = ok({ consents: [{ id: 'c1', status: 'granted' }] });
  const res = await fetch(`${base}/api/privacy-center/proxy/api/v1/sdk/server/consent/management/consents?referenceId=dhirajbarku123@gmail.com&page=1`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.deepEqual(body, { data: { consents: [{ id: 'c1', status: 'granted' }] } });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].key, 'test-key');
  assert.equal(calls[0].path, '/api/v1/sdk/server/consent/management/consents?referenceId=dhirajbarku123@gmail.com&page=1');
});

test('ALL /api/privacy-center/proxy rejects forbidden paths and traversal with 403', async () => {
  const r1 = await fetch(`${base}/api/privacy-center/proxy/api/v1/admin/secret`);
  assert.equal(r1.status, 403);
  const r2 = await fetch(`${base}/api/privacy-center/proxy/api/v1/sdk/server/..%2Fadmin`);
  assert.equal(r2.status, 403);
  assert.equal(calls.length, 0);
});
