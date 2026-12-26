// Helper for the Digital Anumati consent check.
// Set DA_API_KEY in the backend environment. Never put this key in React code.
const BASE = (process.env.DA_SERVER_API_BASE_URL || 'https://da-uat-cm-api.dev-demo.in').replace(/\/$/, '');

async function call(path, body) {
  if (!process.env.DA_API_KEY) throw new Error('DA_API_KEY is not set');
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.DA_API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    const err = new Error(`Digital Anumati ${res.status}: ${json?.message || 'request failed'}`);
    // The transaction itself is the problem, so a retry cannot help. Match the text
    // too: a 404 for a wrong URL must stay an error.
    const text = JSON.stringify(json);
    err.unusableTransaction = (res.status === 400 && /already mapped/i.test(text))
      || (res.status === 404 && /transaction not found/i.test(text));
    throw err;
  }
  // A timeout or bad JSON here must throw, so it is not mistaken for "no consent".
  const json = await res.json();
  return json?.data ?? json ?? {};
}

// Call once, when a new transactionId comes from the form.
// Links the consent to the user and tells if it is valid.
// An unknown or already mapped transaction gives ok: false.
async function verifyConsent({ transactionId, email, name }) {
  try {
    const r = await call('/api/v1/server/transaction/verify', {
      transactionId,
      referenceId: email,
      referenceIdFlag: 'email',
      referenceInfo: { email, name },
    });
    return { ok: r.valid === true };
  } catch (err) {
    if (err.unusableTransaction) return { ok: false };
    throw err;
  }
}

// Call any time later, to check if consent is still live.
async function hasConsent(email, purposeId) {
  const r = await call('/api/v1/sdk/server/consent/verify/check', {
    checks: [{ referenceId: email, purposeId }],
  });
  return r.results?.[0]?.valid === true;
}

// Reads a purpose ID from the environment. Call before verifyConsent, so a
// missing setting fails before the transaction is linked.
function purposeFromEnv(name) {
  if (!process.env[name]) throw new Error(`${name} is not set`);
  return process.env[name];
}

module.exports = { purposeFromEnv, verifyConsent, hasConsent };
