import { useEffect, useRef } from 'react';

/**
 * Close a modal / drawer / panel when the user presses Escape.
 * Pass `enabled = false` while the modal is closed or busy (saving, deleting).
 * A confirm/alert dialog shown on top handles Escape itself, so we skip then.
 */
export default function useEscapeKey(enabled, onClose) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[data-dialog-host]')) return;
      if (typeof closeRef.current === 'function') closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
