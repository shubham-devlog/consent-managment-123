import React, { useEffect, useRef } from 'react';
import { apiUrl } from '../api';

const DA_WIDGET_SCRIPT_SRC = 'https://cdn.digitalanumati.com/widget/uat/v1/anumati-dpdp-consent-v1.js';
const DA_SITE_KEY = 'APP_httpsconsent-managmentvercelapp_1787731184295';
const DA_APPLICATION_ID = '59f069b2-c799-403c-bbc5-4ae0ed04de62';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function PrivacyCenterWidget({ referenceId }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const ref = String(referenceId || '').trim();
    if (!ref) return;

    const proxyBaseUrl = apiUrl('/api/privacy-center/proxy');
    window.__DA_PC_CONFIG__ = Object.assign(window.__DA_PC_CONFIG__ || {}, {
      baseUrl: proxyBaseUrl,
      applicationId: DA_APPLICATION_ID,
    });
    delete window.__DA_PC_CONFIG__.pcTokenUrl;
    delete window.__DA_PC_CONFIG__.pcToken;
    delete window.__DA_PC_CONFIG__.apiKey;
    delete window.__DA_PC_CONFIG__.serverKey;

    const identifiers = EMAIL_REGEX.test(ref) ? { email: ref } : { phone: ref };
    const payload = { referenceId: ref, identifiers };

    if (window.Anumati && typeof window.Anumati.identify === 'function') {
      try {
        window.Anumati.identify(payload);
      } catch {
        // ignore SDK identify errors
      }
    } else {
      window.Anumati = window.Anumati || {};
      window.Anumati._q = window.Anumati._q || [];
      window.Anumati._q.push(payload);
    }

    // In React SPA navigation, the SDK script in index.html may have already run before
    // #privacy-center-root mounted. Trigger mount if available, or reload widget script once.
    const rootEl = containerRef.current;
    if (rootEl) {
      rootEl.innerHTML = '';
      const mountTimer = setTimeout(() => {
        if (!rootEl || rootEl.childElementCount > 0) return;
        const oldDynamic = document.querySelector('script[data-da-pc-loader="true"]');
        if (oldDynamic) oldDynamic.remove();
        const script = document.createElement('script');
        script.src = `${DA_WIDGET_SCRIPT_SRC}?pc_mount=${Date.now()}`;
        script.async = true;
        script.setAttribute('data-site-key', DA_SITE_KEY);
        script.setAttribute('application-id', DA_APPLICATION_ID);
        script.setAttribute('data-da-pc-loader', 'true');
        document.body.appendChild(script);
      }, 250);

      return () => clearTimeout(mountTimer);
    }
  }, [referenceId]);

  if (!referenceId) return null;

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 12,
        padding: 24,
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.03)',
        minHeight: 460,
      }}
    >
      <div
        id="privacy-center-root"
        ref={containerRef}
        data-reference-id={referenceId}
      />
    </div>
  );
}
