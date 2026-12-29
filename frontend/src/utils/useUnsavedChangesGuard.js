import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { showConfirm } from './dialog';

/**
 * While `isDirty` is true: the browser warns on close/refresh, and clicking
 * a link to another page inside the app asks the user before leaving.
 */
export default function useUnsavedChangesGuard(isDirty) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!isDirty) return undefined;
    const warnOnUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const askBeforeLeaving = async (e) => {
      const link = e.target.closest?.('a[href]');
      if (!link || link.target === '_blank' || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname + url.search === window.location.pathname + window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      const leave = await showConfirm('You have unsaved changes. Leave without saving?', {
        title: 'Unsaved changes', confirmLabel: 'Leave', danger: true,
      });
      if (leave) {
        document.removeEventListener('click', askBeforeLeaving, true);
        window.removeEventListener('beforeunload', warnOnUnload);
        navigate(url.pathname + url.search + url.hash);
      }
    };
    window.addEventListener('beforeunload', warnOnUnload);
    document.addEventListener('click', askBeforeLeaving, true);
    return () => {
      window.removeEventListener('beforeunload', warnOnUnload);
      document.removeEventListener('click', askBeforeLeaving, true);
    };
  }, [isDirty, navigate]);
}
