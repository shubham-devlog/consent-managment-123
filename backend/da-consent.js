// Helper for the Digital Anumati consent check.
// Set DA_API_KEY in the backend environment. Never put this key in React code.
const BASE = (process.env.DA_SERVER_API_BASE_URL || 'https://da-uat-cm-api.dev-demo.in').replace(/\/$/, '');

const ENV_NAMES = ['DA_API_KEY', 'DA_SERVER_API_BASE_URL', 'DA_LOGIN_PURPOSE_ID', 'DA_REGISTER_PURPOSE_ID'];

// Call at startup. Logs names only, never values.
function logConfig() {
  for (const name of ENV_NAMES) console.log(`Consent config: ${name} ${process.env[name]?.trim() ? 'set' : 'MISSING'}`);
}

// step: config, verify or check.
function consentError(step, message, status) {
  return Object.assign(new Error(message), { step, status });
}

function logFailure(err) {
  // Node includes the header value in some fetch errors, so never log the key.
  const key = process.env.DA_API_KEY;
  const reason = [err.message, err.cause?.code].filter(Boolean).join(' ');
  const message = key ? reason.replaceAll(key, '[hidden]') : reason;
  console.error(`Consent check failed: step=${err.step || 'unknown'} status=${err.status || 'none'} message=${message}`);
}

function requireEnv(name) {
  if (!process.env[name]?.trim()) throw consentError('config', `${name} is not set`);
  return process.env[name];
}

async function call(step, path, body) {
  requireEnv('DA_API_KEY');
  try { new URL(BASE); } catch { throw consentError('config', 'DA_SERVER_API_BASE_URL is not a valid URL'); }
  let status;
  try {
    const res = await request(path, body);
    status = res.status;
    if (res.ok) {
      // A timeout or bad JSON here must throw, so it is not mistaken for "no consent".
      const json = await res.json();
      return json?.data ?? json ?? {};
    }
    const json = await res.json().catch(() => null);
    const err = new Error(json?.message || 'request failed');
    // The transaction itself is the problem, so a retry cannot help. Match the text
    // too: a 404 for a wrong URL must stay an error.
    const text = JSON.stringify(json);
    err.unusableTransaction = (status === 400 && /already mapped/i.test(text))
      || (status === 404 && /transaction not found/i.test(text));
    throw err;
  } catch (err) {
    throw Object.assign(consentError(step, err.message, status), {
      cause: err.cause, unusableTransaction: err.unusableTransaction,
    });
  }
}

function request(path, body) {
  return fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.DA_API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
}

// Call once, when a new transactionId comes from the form.
// Links the consent to the user. ok: the transaction is valid.
// granted: it is valid and the user granted this purpose (or overall consent if no purposeId).
// An unknown or already mapped transaction gives false for both.
async function verifyConsent({
  transactionId,
  email,
  name,
  purposeId,
  referenceId,
  referenceIdFlag,
  referenceInfo,
}) {
  const refId = referenceId || email;
  const refFlag = referenceIdFlag || 'email';
  const refInfo = referenceInfo || (refFlag === 'email' ? { email: refId, name } : { [refFlag]: refId, name });
  try {
    const r = await call('verify', '/api/v1/server/transaction/verify', {
      transactionId,
      referenceId: refId,
      referenceIdFlag: refFlag,
      referenceInfo: refInfo,
    });
    const ok = r.valid === true;
    const hasGrantedPurpose = purposeId
      ? r.purposes?.[purposeId] === 'granted'
      : r.overallStatus === 'granted' || Object.values(r.purposes || {}).includes('granted');
    return { ok, granted: ok && hasGrantedPurpose, data: r };
  } catch (err) {
    if (err.unusableTransaction) return { ok: false, granted: false };
    throw err;
  }
}

// Call any time later, to check if consent is still live.
async function hasConsent(email, purposeId) {
  const r = await call('check', '/api/v1/sdk/server/consent/verify/check', {
    checks: [{ referenceId: email, purposeId }],
  });
  return r.results?.[0]?.valid === true;
}

module.exports = { logConfig, logFailure, requireEnv, verifyConsent, hasConsent };
