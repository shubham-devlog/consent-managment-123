import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import PrivacyCenterWidget from '../components/PrivacyCenterWidget';

const STORAGE_KEY = 'aqua_pc_reference_id';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function PrivacyCenter() {
  const { user } = useAuth();
  const [activeRef, setActiveRef] = useState(() => {
    return user?.email || localStorage.getItem(STORAGE_KEY) || '';
  });
  const [inputRef, setInputRef] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.email && !activeRef) {
      setActiveRef(user.email);
    }
  }, [user, activeRef]);

  const handleContinue = (event) => {
    event.preventDefault();
    const trimmed = inputRef.trim();
    const isEmail = EMAIL_REGEX.test(trimmed);
    const isPhone = /^\d{10}$/.test(trimmed);
    if (!isEmail && !isPhone) {
      setError('Please enter a valid email address or 10-digit mobile number.');
      return;
    }
    setError('');
    localStorage.setItem(STORAGE_KEY, trimmed);
    setActiveRef(trimmed);
  };

  const handleSwitchIdentity = () => {
    localStorage.removeItem(STORAGE_KEY);
    setInputRef(activeRef);
    setActiveRef('');
    setError('');
  };

  const isEmail = EMAIL_REGEX.test(activeRef);

  return (
    <main className="page" style={{ maxWidth: 1120, margin: '0 auto', padding: '32px 20px 64px' }}>
      <div style={{ marginBottom: 24 }}>
        <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--water-dark)', textTransform: 'uppercase', marginBottom: 6 }}>
          DPDP Act Compliance
        </p>
        <h1 className="section-title" style={{ marginBottom: 6 }}>Data Privacy &amp; Consent Center</h1>
        <p style={{ color: 'var(--ink-soft)', fontSize: '0.95rem' }}>
          View your granted consents, audit history, privacy requests, and exercise your rights under the DPDP Act.
        </p>
      </div>

      {activeRef ? (
        <>
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              padding: '16px 22px',
              marginBottom: 22,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.03)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  background: '#ecfdf5',
                  color: '#059669',
                  fontWeight: 700,
                  fontSize: 18,
                }}
                aria-hidden="true"
              >
                ✓
              </span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#059669' }}>
                  {isEmail ? 'Verified Email Reference' : 'Verified Mobile Reference'}
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#1e293b' }}>
                  {isEmail ? activeRef : `+91 ${activeRef}`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSwitchIdentity}
              className="btn btn-outline btn-sm"
              style={{ color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
            >
              Switch Identity
            </button>
          </div>

          <PrivacyCenterWidget key={activeRef} referenceId={activeRef} />
        </>
      ) : (
        <div
          style={{
            maxWidth: 480,
            margin: '24px auto',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            padding: 32,
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
          }}
        >
          <h2 style={{ fontSize: '1.25rem', marginBottom: 8 }}>View Your Consent Records</h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-soft)', marginBottom: 20 }}>
            Enter the email address or 10-digit mobile number you used on AquaStore to open your Digital Anumati Privacy Center.
          </p>

          <form onSubmit={handleContinue}>
            <div className="form-group">
              <label htmlFor="pc-ref-input">Email Address or Mobile Number</label>
              <input
                id="pc-ref-input"
                type="text"
                value={inputRef}
                onChange={(e) => setInputRef(e.target.value)}
                placeholder="e.g. dhirajbarku123@gmail.com or 9876543210"
              />
              {error && <div className="error" style={{ marginTop: 6 }}>{error}</div>}
            </div>
            <button type="submit" className="btn btn-primary btn-full">
              Open Privacy Center
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
