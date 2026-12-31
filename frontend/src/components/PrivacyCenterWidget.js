import React, { useCallback, useEffect, useState } from 'react';
import { apiUrl } from '../api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusStyle(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'granted' || s === 'active') {
    return { background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' };
  }
  if (s === 'withdrawn' || s === 'revoked' || s === 'denied') {
    return { background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' };
  }
  return { background: '#fefce8', color: '#a16207', border: '1px solid #fde68a' };
}

export default function PrivacyCenterWidget({ referenceId }) {
  const [activeTab, setActiveTab] = useState('consents');
  const [consents, setConsents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [detailsById, setDetailsById] = useState({});
  const [loadingDetailId, setLoadingDetailId] = useState(null);
  const [actionMsg, setActionMsg] = useState('');
  const [withdrawingId, setWithdrawingId] = useState(null);

  // Verify Transaction tool state
  const [txId, setTxId] = useState('');
  const [txName, setTxName] = useState('');
  const [txLoading, setTxLoading] = useState(false);
  const [txResult, setTxResult] = useState(null);

  const fetchConsents = useCallback(async () => {
    const ref = String(referenceId || '').trim();
    if (!ref) return;
    setLoading(true);
    setError('');
    setActionMsg('');
    try {
      const url = apiUrl(
        `/api/privacy-center/proxy/api/v1/sdk/server/consent/management/consents?referenceId=${encodeURIComponent(ref)}&page=1&limit=20`,
      );
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      const json = await res.json().catch(() => ({}));
      if (res.status === 404) {
        setConsents([]);
        return;
      }
      if (!res.ok) {
        setError(json?.message || `Unable to load consent records (HTTP ${res.status})`);
        setConsents([]);
        return;
      }
      const list = json?.data?.list || json?.data?.consents || json?.list || [];
      setConsents(Array.isArray(list) ? list : []);
    } catch {
      setError('Network error while connecting to Privacy Center backend.');
      setConsents([]);
    } finally {
      setLoading(false);
    }
  }, [referenceId]);

  useEffect(() => {
    setExpandedId(null);
    setDetailsById({});
    fetchConsents();
  }, [fetchConsents]);

  const toggleDetails = async (consentId) => {
    if (expandedId === consentId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(consentId);
    if (detailsById[consentId]) return;

    setLoadingDetailId(consentId);
    try {
      const url = apiUrl(
        `/api/privacy-center/proxy/api/v1/sdk/server/consent/management/consents/${encodeURIComponent(consentId)}/records`,
      );
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.data) {
        setDetailsById((prev) => ({ ...prev, [consentId]: json.data }));
      }
    } catch {
      // ignore detail fetch error; fallback UI will show message
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleWithdraw = async (consentId, recordId) => {
    if (!window.confirm('Are you sure you want to withdraw this consent?')) return;
    setWithdrawingId(recordId);
    setActionMsg('');
    try {
      const res = await fetch(
        apiUrl('/api/privacy-center/proxy/api/v1/sdk/server/consent/management/consents/manage'),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            referenceId: String(referenceId).trim(),
            consentId,
            consentRecordIds: [recordId],
            action: 'withdraw',
          }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setActionMsg('Consent withdrawn successfully.');
        setDetailsById((prev) => {
          const next = { ...prev };
          delete next[consentId];
          return next;
        });
        await fetchConsents();
      } else {
        setActionMsg(json?.message || 'Unable to withdraw consent right now.');
      }
    } catch {
      setActionMsg('Network error while withdrawing consent.');
    } finally {
      setWithdrawingId(null);
    }
  };

  const handleVerifyTransaction = async (e) => {
    e.preventDefault();
    if (!txId.trim()) return;
    setTxLoading(true);
    setTxResult(null);
    const ref = String(referenceId || '').trim();
    const isEmail = EMAIL_REGEX.test(ref);
    try {
      const res = await fetch(apiUrl('/api/consent/verify'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: txId.trim(),
          referenceId: ref,
          referenceIdFlag: isEmail ? 'email' : 'phone',
          referenceInfo: isEmail
            ? { email: ref, name: txName.trim() || 'AquaStore User' }
            : { phone: ref, name: txName.trim() || 'AquaStore User' },
        }),
      });
      const data = await res.json().catch(() => ({}));
      setTxResult({ status: res.status, ok: res.ok, body: data });
      if (res.ok) fetchConsents();
    } catch {
      setTxResult({ status: 0, ok: false, body: { message: 'Network error' } });
    } finally {
      setTxLoading(false);
    }
  };

  const filtered = consents.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      String(c.banner?.name || '').toLowerCase().includes(q) ||
      String(c.application?.name || '').toLowerCase().includes(q) ||
      String(c.status || '').toLowerCase().includes(q) ||
      String(c.firstTransactionId || '').toLowerCase().includes(q)
    );
  });

  const grantedCount = consents.filter((c) => String(c.status).toLowerCase() === 'granted').length;
  const withdrawnCount = consents.filter((c) => ['withdrawn', 'revoked', 'denied'].includes(String(c.status).toLowerCase())).length;

  return (
    <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 24, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
      {/* Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, borderBottom: '1px solid #e2e8f0', paddingBottom: 14, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => setActiveTab('consents')}
            className={`btn btn-sm ${activeTab === 'consents' ? 'btn-primary' : 'btn-outline'}`}
          >
            My Consents ({consents.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('verify')}
            className={`btn btn-sm ${activeTab === 'verify' ? 'btn-primary' : 'btn-outline'}`}
          >
            Verify Transaction
          </button>
        </div>
        {activeTab === 'consents' && (
          <button type="button" onClick={fetchConsents} className="btn btn-outline btn-sm" disabled={loading}>
            {loading ? 'Refreshing…' : '↻ Refresh'}
          </button>
        )}
      </div>

      {activeTab === 'consents' && (
        <>
          {/* Summary KPI cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 20 }}>
            <div style={{ padding: 14, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Total Consents</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{consents.length}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ fontSize: 12, color: '#047857', fontWeight: 600 }}>Active / Granted</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#065f46' }}>{grantedCount}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca' }}>
              <div style={{ fontSize: 12, color: '#b91c1c', fontWeight: 600 }}>Withdrawn / Denied</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#991b1b' }}>{withdrawnCount}</div>
            </div>
          </div>

          {/* Search */}
          {consents.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by banner name, status, or transaction ID…"
                style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14 }}
              />
            </div>
          )}

          {actionMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', fontSize: 13, marginBottom: 14 }}>
              {actionMsg}
            </div>
          )}

          {error && (
            <div style={{ padding: '12px 16px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: 14, marginBottom: 16 }}>
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: '48px 16px', color: '#64748b' }}>
              Loading consent records from Digital Anumati…
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 20px', background: '#f8fafc', borderRadius: 10, border: '1px dashed #cbd5e1' }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>📋</div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                No consent records found for {referenceId}
              </h3>
              <p style={{ fontSize: 13.5, color: '#64748b', maxWidth: 460, margin: '0 auto' }}>
                Verify that this exact email/mobile was used when granting consent (e.g. during Register, Login, or Checkout), or click <strong>Switch Identity</strong> above to check another email.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {filtered.map((item) => {
                const isExpanded = expandedId === item.id;
                const detail = detailsById[item.id];
                const records = detail?.records || [];
                const transactions = detail?.transactions || [];
                return (
                  <div
                    key={item.id}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: 10,
                      overflow: 'hidden',
                      background: '#ffffff',
                    }}
                  >
                    <div style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                      <div style={{ flex: 1, minWidth: 240 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                          <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', margin: 0 }}>
                            {item.banner?.name?.trim() || 'Consent Record'}
                          </h3>
                          <span
                            style={{
                              ...statusStyle(item.status),
                              fontSize: 11.5,
                              fontWeight: 700,
                              padding: '2px 10px',
                              borderRadius: 999,
                              textTransform: 'uppercase',
                            }}
                          >
                            {item.status || 'unknown'}
                          </span>
                        </div>
                        <div style={{ fontSize: 13, color: '#475569', display: 'flex', flexWrap: 'wrap', gap: '6px 18px' }}>
                          <span><strong>App:</strong> {item.application?.name || 'AquaStore'}</span>
                          {item.department?.name && <span><strong>Dept:</strong> {item.department.name}</span>}
                          <span><strong>Granted:</strong> {formatDate(item.createdAt)}</span>
                          <span><strong>Expires:</strong> {formatDate(item.expiresAt)}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 6, fontFamily: 'monospace' }}>
                          Transaction ID: {item.lastTransactionId || item.firstTransactionId || '—'}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleDetails(item.id)}
                        className="btn btn-outline btn-sm"
                      >
                        {isExpanded ? 'Hide Details ▲' : 'View Purposes & Audit ▼'}
                      </button>
                    </div>

                    {isExpanded && (
                      <div style={{ borderTop: '1px solid #e2e8f0', background: '#f8fafc', padding: '16px 20px' }}>
                        {loadingDetailId === item.id ? (
                          <div style={{ fontSize: 13, color: '#64748b' }}>Loading purposes &amp; audit trail…</div>
                        ) : records.length === 0 ? (
                          <div style={{ fontSize: 13, color: '#64748b' }}>No detailed purpose records returned.</div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            {records.map((rec) => {
                              const ps = rec.purposeSnapshot || {};
                              const dataFields = Array.isArray(rec.detailSnapshot) ? rec.detailSnapshot : [];
                              const retentionText = rec.retentionSnapshot?.summary?.text;
                              const isGranted = String(rec.status).toLowerCase() === 'granted';
                              return (
                                <div key={rec.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: 16 }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
                                    <div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                        <strong style={{ fontSize: 14.5, color: '#0f172a' }}>{ps.name || 'Purpose'}</strong>
                                        {ps.version && <span style={{ fontSize: 11, color: '#64748b', background: '#f1f5f9', padding: '2px 7px', borderRadius: 4 }}>{ps.version}</span>}
                                        <span style={{ ...statusStyle(rec.status), fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, textTransform: 'uppercase' }}>
                                          {rec.status}
                                        </span>
                                      </div>
                                      <div style={{ fontSize: 11.5, color: '#64748b', fontFamily: 'monospace', marginTop: 3 }}>
                                        Purpose ID: {rec.purposeId}
                                      </div>
                                    </div>
                                    {isGranted && (
                                      <button
                                        type="button"
                                        onClick={() => handleWithdraw(item.id, rec.id)}
                                        disabled={withdrawingId === rec.id}
                                        className="btn btn-sm"
                                        style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}
                                      >
                                        {withdrawingId === rec.id ? 'Withdrawing…' : 'Withdraw Consent'}
                                      </button>
                                    )}
                                  </div>

                                  {ps.description && (
                                    <p style={{ fontSize: 13, color: '#475569', whiteSpace: 'pre-line', margin: '8px 0 12px' }}>
                                      {ps.description}
                                    </p>
                                  )}

                                  {dataFields.length > 0 && (
                                    <div style={{ marginBottom: 10 }}>
                                      <div style={{ fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Data Collected:</div>
                                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                        {dataFields.map((df, idx) => (
                                          <span
                                            key={idx}
                                            style={{ fontSize: 12, background: '#e0f2fe', color: '#0369a1', padding: '3px 10px', borderRadius: 999, fontWeight: 600 }}
                                          >
                                            {typeof df === 'string' ? df : df.name || df.attribute}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  <div style={{ fontSize: 12, color: '#64748b', display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
                                    {retentionText && <span><strong>Retention:</strong> {retentionText}</span>}
                                    {ps.legalBasisRule?.legalReference && <span><strong>Legal Basis:</strong> {ps.legalBasisRule.legalReference}</span>}
                                    <span><strong>Channel:</strong> {rec.channel || item.channel || 'web_widget'}</span>
                                  </div>
                                </div>
                              );
                            })}

                            {transactions.length > 0 && (
                              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14 }}>
                                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 8 }}>Transaction Audit Log</div>
                                {transactions.map((t) => (
                                  <div key={t.id} style={{ fontSize: 12, color: '#475569', padding: '6px 0', borderTop: '1px solid #f1f5f9', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                                    <span style={{ fontFamily: 'monospace' }}>{t.id}</span>
                                    <span><strong>Outcome:</strong> {t.overallOutcome}</span>
                                    <span><strong>Time:</strong> {formatDate(t.createdAt)}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'verify' && (
        <form onSubmit={handleVerifyTransaction} style={{ maxWidth: 560 }}>
          <p style={{ fontSize: 13.5, color: '#475569', marginBottom: 16 }}>
            Verify a Digital Anumati consent transaction ID against <strong>{referenceId}</strong> via server-side <code>/api/v1/server/transaction/verify</code>.
          </p>
          <div className="form-group">
            <label htmlFor="verify-tx-id">Transaction ID</label>
            <input
              id="verify-tx-id"
              value={txId}
              onChange={(e) => setTxId(e.target.value)}
              placeholder="e.g. 29e0c8e2-103c-46cd-853c-776e7ffc7538"
            />
          </div>
          <div className="form-group">
            <label htmlFor="verify-tx-name">User Name (optional)</label>
            <input
              id="verify-tx-name"
              value={txName}
              onChange={(e) => setTxName(e.target.value)}
              placeholder="e.g. Test User"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={txLoading || !txId.trim()}>
            {txLoading ? 'Verifying…' : 'Verify Consent Transaction'}
          </button>

          {txResult && (
            <pre
              style={{
                marginTop: 16,
                padding: 14,
                borderRadius: 8,
                background: txResult.ok ? '#ecfdf5' : '#fef2f2',
                border: `1px solid ${txResult.ok ? '#a7f3d0' : '#fecaca'}`,
                color: '#0f172a',
                fontSize: 12,
                overflowX: 'auto',
              }}
            >
              {JSON.stringify({ status: txResult.status, ...txResult.body }, null, 2)}
            </pre>
          )}
        </form>
      )}
    </div>
  );
}
