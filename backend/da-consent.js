// Helper for the Digital Anumati consent check.
// Set DA_API_KEY in the backend environment. Never put this key in React code.
const BASE = (process.env.DA_BASE_URL || 'https://da-uat-cm-api.dev-demo.in').replace(/\/$/, '');

async function call(path, body) {
  if (!process.env.DA_API_KEY) throw new Error('DA_API_KEY is not set');
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.DA_API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Digital Anumati ${res.status}: ${json.message || 'request failed'}`);
  return json.data ?? json;
}

// Call once, when a new transactionId comes from the form.
// Links the consent to the user and tells if it is valid.
async function verifyConsent({ transactionId, email, name }) {
  const r = await call('/api/v1/server/transaction/verify', {
    transactionId,
    referenceId: email,
    referenceIdFlag: 'email',
    referenceInfo: { email, name },
  });
  return { ok: r.valid === true, details: r };
}

// Call any time later, to check if consent is still live.
async function hasConsent(email, purposeId) {
  if (!purposeId) throw new Error('DA_LOGIN_PURPOSE_ID is not set');
  const r = await call('/api/v1/sdk/server/consent/verify/check', {
    checks: [{ referenceId: email, purposeId }],
  });
  return r.results?.[0]?.valid === true;
}

module.exports = { verifyConsent, hasConsent };
