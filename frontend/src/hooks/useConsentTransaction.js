import { useCallback, useEffect, useRef } from 'react';

const INPUT = 'input[name="da-transaction-id"]';
const EVENT = 'da:consent:captured';

// IDs that must never be sent again: already submitted, or given for another form.
// Kept outside React because the widget's hidden input stays in the page after navigation.
const blockedIds = new Set();

const lastUsableId = (root) =>
  [...root.querySelectorAll(INPUT)].map(input => input.value).filter(id => id && !blockedIds.has(id)).pop();

// Finds the Digital Anumati transaction ID for the form that is shown now.
// formName: changes when another form is shown, so its old consent is dropped.
export function useConsentTransaction(formName) {
  const capturedId = useRef(null);

  useEffect(() => {
    // Any ID already in the page belongs to an earlier form.
    document.querySelectorAll(INPUT).forEach(input => input.value && blockedIds.add(input.value));

    const onCaptured = (event) => {
      const id = event.detail?.transactionId;
      if (id && !blockedIds.has(id)) capturedId.current = id;
    };
    window.addEventListener(EVENT, onCaptured);
    document.addEventListener(EVENT, onCaptured);
    return () => {
      window.removeEventListener(EVENT, onCaptured);
      document.removeEventListener(EVENT, onCaptured);
      if (capturedId.current) blockedIds.add(capturedId.current);
      capturedId.current = null;
    };
  }, [formName]);

  // The widget usually adds its hidden input to document.body, not to the form.
  const getTransactionId = useCallback(
    (form) => capturedId.current || lastUsableId(form) || lastUsableId(document),
    [],
  );

  const markSubmitted = useCallback((id) => {
    if (id) blockedIds.add(id);
    capturedId.current = null;
  }, []);

  return { getTransactionId, markSubmitted };
}
