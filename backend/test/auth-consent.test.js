// Real Express routes and helper, with a fake DA server and stubbed database calls.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');
const bcrypt = require('bcryptjs');

let da, app, base, User, calls, daReply, saved, created, existing;
const listen = (handler) => new Promise((resolve) => {
  const server = http.createServer(handler).listen(0, '127.0.0.1', () => resolve(server));
});
const url = (server) => `http://127.0.0.1:${server.address().port}`;

before(async () => {
  da = await listen((req, res) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      calls.push({ path: req.url, key: req.headers['x-api-key'], body: JSON.parse(raw) });
      res.writeHead(daReply.status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(daReply.body));
    });
  });
  process.env.DA_BASE_URL = url(da);
  User = require('../models/User');
  User.findOne = async () => existing;
  User.create = async (data) => { created = data; return new User(data); };
  User.prototype.save = async function () { saved = this.transactionId; };
  const api = express().use(express.json()).use('/', require('../routes/auth'));
  app = await listen(api);
  base = url(app);
});
after(() => { da.close(); app.close(); });
beforeEach(() => {
  process.env.DA_API_KEY = 'test-key';
  process.env.DA_LOGIN_PURPOSE_ID = 'purpose-1';
  calls = []; saved = undefined; created = undefined;
  daReply = { status: 200, body: { data: { valid: true } } };
  existing = new User({ name: 'Test', email: 'test@example.com', password: bcrypt.hashSync('pw', 4) });
});

const post = async (path, body) => {
  const res = await fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const login = (extra) => post('/login', { email: 'test@example.com', password: 'pw', ...extra });
const register = (extra) => {
  existing = null;
  return post('/register', { name: 'Test', email: 'test@example.com', password: 'pw', ...extra });
};

test('login verifies and saves a new transaction', async () => {
  const r = await login({ transactionId: 'tx1' });
  assert.equal(r.status, 200);
  assert.ok(r.body.token);
  assert.equal(saved, 'tx1');
  assert.deepEqual(calls, [{
    path: '/api/v1/server/transaction/verify', key: 'test-key',
    body: { transactionId: 'tx1', referenceId: 'test@example.com', referenceIdFlag: 'email', referenceInfo: { email: 'test@example.com', name: 'Test' } },
  }]);
});
test('login rejects an invalid transaction', async () => {
  daReply.body = { data: { valid: false } };
  const r = await login({ transactionId: 'tx1' });
  assert.equal(r.status, 403);
  assert.equal(r.body.token, undefined);
  assert.equal(saved, undefined);
});
test('login without a transaction uses existing consent', async () => {
  daReply.body = { data: { results: [{ valid: true }] } };
  assert.equal((await login()).status, 200);
  assert.equal(calls[0].path, '/api/v1/sdk/server/consent/verify/check');
  assert.deepEqual(calls[0].body, { checks: [{ referenceId: 'test@example.com', purposeId: 'purpose-1' }] });
});
test('login without live consent is rejected', async () => {
  daReply.body = { data: { results: [{ valid: false }] } };
  assert.equal((await login()).status, 403);
});
test('wrong password never calls DA', async () => {
  assert.equal((await login({ password: 'bad', transactionId: 'tx1' })).status, 401);
  assert.equal(calls.length, 0);
});
test('DA failure or missing config gives 503 and no token', async () => {
  daReply = { status: 500, body: { message: 'internal detail' } };
  const r = await login({ transactionId: 'tx1' });
  assert.equal(r.status, 503);
  assert.doesNotMatch(JSON.stringify(r.body), /internal detail|token/);
  delete process.env.DA_API_KEY;
  assert.equal((await login({ transactionId: 'tx1' })).status, 503);
  process.env.DA_API_KEY = 'test-key';
  delete process.env.DA_LOGIN_PURPOSE_ID;
  assert.equal((await login()).status, 503);
});
test('register requires a transaction', async () => {
  for (const transactionId of [undefined, '', { $ne: null }]) {
    assert.equal((await register({ transactionId })).status, 403);
  }
  assert.equal(calls.length, 0);
  assert.equal(created, undefined);
});
test('register creates the user only with valid consent', async () => {
  daReply.body = { data: { valid: false } };
  assert.equal((await register({ transactionId: 'tx2' })).status, 403);
  assert.equal(created, undefined);
  daReply.body = { data: { valid: true } };
  assert.equal((await register({ transactionId: 'tx2' })).status, 201);
  assert.equal(created.transactionId, 'tx2');
});
