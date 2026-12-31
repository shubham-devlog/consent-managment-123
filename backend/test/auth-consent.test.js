// Real Express routes and helper, with a fake DA server and stubbed database calls.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');
const bcrypt = require('bcryptjs');

let da, app, base, User, calls, verifyReply, checkReply, saved, created, existing;
const VERIFY = '/api/v1/server/transaction/verify';
const CHECK = '/api/v1/sdk/server/consent/verify/check';
const ok = (data) => ({ status: 200, body: { data } });
const LOGIN_ID = 'purpose-login';
const REGISTER_ID = 'purpose-register';
// Same shape as a real transaction/verify reply.
const verified = (purposes, valid = true) => ok({ verified: true, valid, overallStatus: 'granted', expiresAt: null, purposes });
const GRANTED = verified({ [LOGIN_ID]: 'granted', [REGISTER_ID]: 'granted' });
const NO_CONSENT = ok({ results: [{ valid: false }] });
const MAPPED = { status: 400, body: { success: false, message: 'Transaction already mapped' } };
const NOT_FOUND = { status: 404, body: { success: false, message: 'Transaction not found', errors: [] } };
const MESSAGE = 'Please tick the box and accept the consent notice to continue';
const paths = () => calls.map((c) => c.path);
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
      const reply = req.url === VERIFY ? verifyReply : checkReply;
      if (reply.hang === 'headers') return;
      res.writeHead(reply.status, { 'Content-Type': 'application/json' });
      if (reply.hang === 'body') { res.write('{'); return; }
      res.end(JSON.stringify(reply.body));
    });
  });
  process.env.DA_SERVER_API_BASE_URL = url(da);
  User = require('../models/User');
  User.findOne = async () => existing;
  User.create = async (data) => { created = data; return new User(data); };
  User.prototype.save = async function () { saved = this.transactionId; };
  const api = express().use(express.json()).use('/', require('../routes/auth'));
  app = await listen(api);
  base = url(app);
});
after(() => { da.closeAllConnections(); da.close(); app.close(); });
beforeEach(() => {
  delete process.env.DA_WEBHOOK_SECRET; // login and register must not need it
  process.env.DA_API_KEY = 'test-key';
  process.env.DA_LOGIN_PURPOSE_ID = 'purpose-login';
  calls = []; saved = undefined; created = undefined;
  process.env.DA_REGISTER_PURPOSE_ID = 'purpose-register';
  verifyReply = GRANTED;
  checkReply = ok({ results: [{ valid: true }] });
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

const denied = (r, status) => {
  assert.equal(r.status, status);
  assert.equal(r.body.token, undefined);
  assert.equal(created, undefined);
  assert.equal(saved, undefined);
  if (status === 403) assert.equal(r.body.message, MESSAGE);
};

test('register with valid consent creates the user and saves the transaction', async () => {
  const r = await register({ transactionId: 'tx1' });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.equal(created.transactionId, 'tx1');
  assert.deepEqual(calls, [
    { path: VERIFY, key: 'test-key', body: { transactionId: 'tx1', referenceId: 'test@example.com', referenceIdFlag: 'email', referenceInfo: { email: 'test@example.com', name: 'Test' } } },
  ]);
});
test('register without a usable transactionId: 403', async () => {
  for (const transactionId of [undefined, '', { $ne: null }]) denied(await register({ transactionId }), 403);
  assert.equal(calls.length, 0);
});
test('register with an invalid, already mapped or unknown transaction: 403', async () => {
  for (const reply of [verified({ [REGISTER_ID]: 'granted' }, false), MAPPED, NOT_FOUND]) {
    verifyReply = reply;
    denied(await register({ transactionId: 'tx1' }), 403);
  }
  assert.deepEqual(paths(), [VERIFY, VERIFY, VERIFY]);
});
test('register with the purpose unticked: 403', async () => {
  for (const purposes of [{ [REGISTER_ID]: 'denied' }, { [LOGIN_ID]: 'granted' }, {}, undefined]) {
    verifyReply = verified(purposes);
    denied(await register({ transactionId: 'tx1' }), 403);
  }
});
test('register with a taken email or bad fields: 400, DA not called', async () => {
  assert.equal((await post('/register', { name: 'T', email: 'test@example.com', password: 'pw', transactionId: 'tx1' })).status, 400);
  assert.equal((await register({ email: { $ne: null }, transactionId: 'tx1' })).status, 400);
  assert.equal(calls.length, 0);
});
test('login with new valid consent uses the database email', async () => {
  const r = await login({ email: 'TYPED@example.com', transactionId: 'tx1' });
  assert.equal(r.status, 200);
  assert.ok(r.body.token);
  assert.equal(saved, 'tx1');
  assert.deepEqual(paths(), [VERIFY]);
  assert.equal(calls[0].body.referenceId, 'test@example.com');
});
test('login without transactionId but with live consent succeeds', async () => {
  assert.equal((await login()).status, 200);
  assert.deepEqual(paths(), [CHECK]);
  assert.deepEqual(calls[0].body, { checks: [{ referenceId: 'test@example.com', purposeId: LOGIN_ID }] });
});
test('login without any consent: 403', async () => {
  checkReply = NO_CONSENT;
  denied(await login(), 403);
  checkReply = ok({ results: [] });
  denied(await login(), 403);
});
test('login with the purpose unticked: 403', async () => {
  verifyReply = verified({ [LOGIN_ID]: 'denied', [REGISTER_ID]: 'granted' });
  checkReply = NO_CONSENT;
  denied(await login({ transactionId: 'tx1' }), 403);
  assert.deepEqual(paths(), [VERIFY, CHECK]);
});
test('login with already mapped or unknown transaction depends on live consent', async () => {
  for (const reply of [MAPPED, NOT_FOUND]) {
    verifyReply = reply;
    checkReply = ok({ results: [{ valid: true }] });
    assert.equal((await login({ transactionId: 'tx1' })).status, 200);
    assert.equal(saved, undefined);
    checkReply = NO_CONSENT;
    denied(await login({ transactionId: 'tx1' }), 403);
  }
});
test('responses without a data wrapper work', async () => {
  verifyReply = { status: 200, body: { valid: true, purposes: { [LOGIN_ID]: 'granted' } } };
  checkReply = { status: 200, body: { results: [{ valid: true }] } };
  assert.equal((await login({ transactionId: 'tx1' })).status, 200);
  assert.equal((await login()).status, 200);
});
test('wrong password: 401, DA not called', async () => {
  assert.equal((await login({ password: 'bad', transactionId: 'tx1' })).status, 401);
  assert.equal(calls.length, 0);
});
test('timeout after 10 seconds: 503', async (t) => {
  const realTimeout = AbortSignal.timeout.bind(AbortSignal);
  const limits = [];
  t.mock.method(AbortSignal, 'timeout', (ms) => { limits.push(ms); return realTimeout(100); });
  for (const hang of ['headers', 'body']) {
    checkReply = { status: 200, hang };
    verifyReply = { status: 200, hang };
    denied(await login(), 503);
    denied(await register({ transactionId: 'tx1' }), 503);
    existing = new User({ name: 'Test', email: 'test@example.com', password: bcrypt.hashSync('pw', 4) });
  }
  assert.ok(limits.every((ms) => ms === 10000));
});
test('DA errors: 503, details logged but not returned', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  for (const status of [400, 401, 404, 500]) {
    verifyReply = { status, body: { message: 'internal detail' } };
    const r = await login({ transactionId: 'tx1' });
    denied(r, 503);
    assert.doesNotMatch(JSON.stringify(r.body), /internal detail/);
    assert.equal(log.mock.calls.at(-1).arguments[0], `Consent check failed: step=verify status=${status} message=internal detail`);
  }
});
test('failure in the live check is logged with its step and status', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  checkReply = { status: 401, body: { message: 'Invalid key test-key' } };
  denied(await login(), 503);
  assert.equal(log.mock.calls[0].arguments[0], 'Consent check failed: step=check status=401 message=Invalid key [hidden]');
});
test('startup log shows names only', (t) => {
  const log = t.mock.method(console, 'log', () => {});
  delete process.env.DA_REGISTER_PURPOSE_ID;
  require('../da-consent').logConfig();
  assert.deepEqual(log.mock.calls.map((c) => c.arguments[0]), [
    'Consent config: DA_API_KEY set',
    'Consent config: DA_SERVER_API_BASE_URL set',
    'Consent config: DA_LOGIN_PURPOSE_ID set',
    'Consent config: DA_REGISTER_PURPOSE_ID MISSING',
  ]);
});
test('missing env variable: 503, DA not called', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  for (const name of ['DA_API_KEY', 'DA_LOGIN_PURPOSE_ID']) {
    const old = process.env[name];
    delete process.env[name];
    denied(await login({ transactionId: 'tx1' }), 503);
    process.env[name] = old;
  }
  for (const name of ['DA_API_KEY', 'DA_REGISTER_PURPOSE_ID']) {
    const old = process.env[name];
    delete process.env[name];
    denied(await register({ transactionId: 'tx1' }), 503);
    process.env[name] = old;
  }
  assert.equal(calls.length, 0);
  assert.deepEqual(log.mock.calls.map((c) => c.arguments[0]), [
    'DA_API_KEY', 'DA_LOGIN_PURPOSE_ID', 'DA_API_KEY', 'DA_REGISTER_PURPOSE_ID',
  ].map((name) => `Consent check failed: step=config status=none message=${name} is not set`));
});
test('a malformed API key is never logged or returned', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  process.env.DA_API_KEY = 'secret\nkey';
  const r = await login();
  denied(r, 503);
  assert.doesNotMatch(JSON.stringify(r.body) + log.mock.calls[0].arguments[0], /secret/);
});
