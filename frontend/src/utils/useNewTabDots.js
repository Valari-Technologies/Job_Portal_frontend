import { useCallback, useEffect, useState } from 'react';
import { getAuthenticatedUser } from '../services/auth/adminAuthService';

const REFRESH_MS = 60000;

/**
 * Red "new" dots for the tabs of a review page.
 * `fetchActivity` returns when each tab's content last changed. A tab shows a dot when it
 * changed after the admin last had it open; opening the tab clears it. The "last seen" times
 * are kept in this browser for each admin.
 */
export default function useNewTabDots(name, fetchActivity, activeTab) {
  const user = getAuthenticatedUser();
  const storageKey = `tnjobz_seen_${name}_${user?.email || user?.id || 'admin'}`;
  const [activity, setActivity] = useState(null);
  const [, bump] = useState(0);

  const readSeen = useCallback(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
      return {};
    }
  }, [storageKey]);

  const writeSeen = useCallback((updates) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...readSeen(), ...updates }));
    } catch { /* storage unavailable: the dots simply come back next visit */ }
  }, [storageKey, readSeen]);

  const refresh = useCallback(async () => {
    const next = await fetchActivity();
    if (next) setActivity(next);
    return next;
  }, [fetchActivity]);

  useEffect(() => {
    const run = () => { refresh(); };
    run();
    const timer = setInterval(run, REFRESH_MS);
    window.addEventListener('focus', run);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', run);
    };
  }, [refresh]);

  // The tab that is open counts as seen, so it never shows a dot while someone is looking at it.
  useEffect(() => {
    if (activity && activity[activeTab]) writeSeen({ [activeTab]: activity[activeTab] });
  }, [activity, activeTab, writeSeen]);

  /** Call just before switching tabs, so the tab being left is marked as seen up to now. */
  const leaveTab = useCallback((tab) => {
    if (activity && activity[tab]) writeSeen({ [tab]: activity[tab] });
    bump((n) => n + 1);
  }, [activity, writeSeen]);

  /** After the admin's own decision: fetch fresh times and count these tabs as seen. */
  const acknowledge = useCallback(async (tabs) => {
    const next = await refresh();
    if (!next) return;
    const updates = {};
    tabs.forEach((tab) => { if (next[tab]) updates[tab] = next[tab]; });
    writeSeen(updates);
    bump((n) => n + 1);
  }, [refresh, writeSeen]);

  const seen = readSeen();
  const dots = {};
  if (activity) {
    Object.keys(activity).forEach((tab) => {
      dots[tab] = tab !== activeTab && Boolean(activity[tab]) && (!seen[tab] || activity[tab] > seen[tab]);
    });
  }
  return { dots, leaveTab, acknowledge };
}
