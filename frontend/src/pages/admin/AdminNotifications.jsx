import { useState, useEffect, useCallback } from 'react';
import { Bell, CheckCheck, Briefcase, FileText, Calendar, UserCheck, Building2, ChevronRight, RefreshCw, X, Clock } from 'lucide-react';
import { onActivateKey } from '../../utils/a11y';
import PageError from '../../components/common/PageError';
import {
  getAdminNotifications,
  markAdminNotificationAsRead,
  markAllAdminNotificationsAsRead,
} from '../../services/admin/adminNotificationsService';

function getCategoryIcon(notif) {
  const ref = String(notif?.reference_type || notif?.notification_type || '').toLowerCase();
  if (ref.includes('job')) return <Briefcase className="h-5 w-5 text-blue-600" />;
  if (ref.includes('application')) return <FileText className="h-5 w-5 text-indigo-600" />;
  if (ref.includes('interview')) return <Calendar className="h-5 w-5 text-emerald-600" />;
  if (ref.includes('employer') || ref.includes('company')) return <Building2 className="h-5 w-5 text-amber-600" />;
  if (ref.includes('hr') || ref.includes('user')) return <UserCheck className="h-5 w-5 text-purple-600" />;
  return <Bell className="h-5 w-5 text-[#4A1DDF]" />;
}

function getCategoryLabel(notif) {
  const raw = notif?.reference_type || notif?.notification_type || 'general';
  return String(raw).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AdminNotifications() {
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [results, setResults] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'unread'
  const [activeNotification, setActiveNotification] = useState(null);

  const loadNotifications = useCallback(async (tab = activeTab) => {
    setLoading(true);
    const res = await getAdminNotifications({ unread_only: tab === 'unread' });
    setLoadFailed(Boolean(res.loadFailed));
    if (res.loadFailed) {
      setLoading(false);
      return;
    }
    setResults(res.results || []);
    setUnreadCount(res.unread_count || 0);
    setTotalCount(res.total_count ?? (res.results || []).length);
    setLoading(false);
  }, [activeTab]);

  useEffect(() => {
    loadNotifications(activeTab);
  }, [activeTab, loadNotifications]);

  useEffect(() => {
    if (!activeNotification) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setActiveNotification(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeNotification]);

  const handleOpenNotification = async (notif) => {
    setActiveNotification(notif);
    if (!notif.is_read) {
      setResults((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, is_read: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      await markAdminNotificationAsRead(notif.id);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setResults((prev) => prev.map((item) => ({ ...item, is_read: true })));
    setUnreadCount(0);
    await markAllAdminNotificationsAsRead();
    if (activeTab === 'unread') {
      loadNotifications('unread');
    }
  };

  if (loadFailed) {
    return <PageError title="We couldn't load notifications" onRetry={() => loadNotifications(activeTab)} />;
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-fadeIn font-sans pb-8 max-w-5xl">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-50 text-[#4A1DDF] rounded-xl">
              <Bell className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Notifications</h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#4A1DDF] text-white text-xs font-extrabold">
                {unreadCount} new
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-slate-600 mt-1">
            Live activity from recruiters you created — job posts, applications, interviews, and account updates.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadNotifications(activeTab)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="px-4 py-2.5 rounded-xl bg-indigo-50 text-[#4A1DDF] hover:bg-indigo-100 disabled:opacity-50 text-xs font-extrabold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark all as read</span>
          </button>
        </div>
      </div>

      {/* Main card box panel */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {/* Tabs */}
        <div className="border-b border-slate-150 flex items-center justify-between px-6 py-2.5">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`py-2 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
                activeTab === 'all'
                  ? 'border-[#4A1DDF] text-slate-900 font-bold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('unread')}
              className={`py-2 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
                activeTab === 'unread'
                  ? 'border-[#4A1DDF] text-slate-900 font-bold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
        </div>

        {/* Notifications list */}
        <div className="divide-y divide-slate-100">
          {loading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 animate-pulse">
                  <div className="h-10 w-10 bg-slate-200 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-1/3" />
                    <div className="h-3 bg-slate-100 rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="py-16 text-center">
              <div className="max-w-md mx-auto space-y-2 px-6">
                <h4 className="text-lg font-bold text-slate-900">
                  {activeTab === 'unread' ? 'You’re all caught up' : 'No notifications yet'}
                </h4>
                <p className="text-sm font-medium text-slate-600 leading-relaxed">
                  {activeTab === 'unread'
                    ? 'There are no unread notifications right now.'
                    : 'Notifications for jobs posted, applications, and updates from your recruiters will appear here.'}
                </p>
              </div>
            </div>
          ) : (
            results.map((notif) => (
              <div role="button" tabIndex={0} onKeyDown={onActivateKey}
                key={notif.id}
                onClick={() => handleOpenNotification(notif)}
                className={`p-4 sm:p-5 flex items-start gap-4 hover:bg-indigo-50/40 transition-colors cursor-pointer ${
                  !notif.is_read ? 'bg-indigo-50/20' : 'bg-white'
                }`}
              >
                <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 shrink-0 mt-0.5">
                  {getCategoryIcon(notif)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <h5 className={`text-sm ${!notif.is_read ? 'font-extrabold text-slate-900' : 'font-bold text-slate-700'}`}>
                      {notif.title}
                    </h5>
                    <span className="text-xs font-semibold text-slate-400 shrink-0">
                      {notif.created_at}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                    {notif.message}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-center">
                  {!notif.is_read && <span className="h-2.5 w-2.5 rounded-full bg-[#4A1DDF]" />}
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Centered Notification Detail Modal */}
      {activeNotification && (
        <div
          onClick={() => setActiveNotification(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-notification-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 p-6 border-b border-slate-100">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="h-11 w-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                  {getCategoryIcon(activeNotification)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-[#4A1DDF] border border-indigo-100 text-[11px] font-extrabold">
                      {getCategoryLabel(activeNotification)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      {activeNotification.created_at}
                    </span>
                  </div>
                  <h2
                    id="admin-notification-modal-title"
                    className="text-base sm:text-lg font-black text-slate-900 break-words"
                  >
                    {activeNotification.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveNotification(null)}
                aria-label="Close notification details"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <p className="text-sm font-medium text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                {activeNotification.message}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveNotification(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-extrabold hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
