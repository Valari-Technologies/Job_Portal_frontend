import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  FileText,
  Calendar,
  Briefcase,
  UserCheck,
  FileUp,
  ChevronRight,
  RotateCcw,
  X
} from 'lucide-react';
import CandidateLayout from '../../components/candidate/layout/CandidateLayout';
import { useCandidateUser } from '../../context/CandidateUserContext';
import useEscapeKey from '../../utils/useEscapeKey';
import { onActivateKey } from '../../utils/a11y';

export default function CandidateNotificationsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('selected');

  const {
    notifications,
    unreadCount,
    isLoadingNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    refreshNotifications
  } = useCandidateUser();

  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [activeNotification, setActiveNotification] = useState(null);
  useEscapeKey(Boolean(activeNotification), () => setActiveNotification(null));

  useEffect(() => {
    if (selectedId && notifications.length > 0) {
      const match = notifications.find((n) => String(n.id) === String(selectedId));
      if (match) {
        setActiveNotification(match);
        if (!match.is_read) {
          markNotificationAsRead(match.id);
        }
      }
    }
  }, [selectedId, notifications, markNotificationAsRead]);

  const filteredNotifications = (notifications || []).filter((item) => {
    if (filter === 'unread') return !item.is_read;
    return true;
  });

  const getCategoryIcon = (refType) => {
    switch (String(refType || '').toLowerCase()) {
      case 'application':
        return <FileText className="h-5 w-5 text-[#3B00FF]" />;
      case 'interview':
        return <Calendar className="h-5 w-5 text-emerald-600" />;
      case 'job':
        return <Briefcase className="h-5 w-5 text-blue-600" />;
      case 'profile':
        return <UserCheck className="h-5 w-5 text-purple-600" />;
      case 'resume':
        return <FileUp className="h-5 w-5 text-amber-600" />;
      default:
        return <Bell className="h-5 w-5 text-[#3B00FF]" />;
    }
  };

  const handleOpenNotification = (item) => {
    if (!item.is_read) {
      markNotificationAsRead(item.id);
    }
    setActiveNotification(item);
  };

  const handleCloseModal = () => {
    setActiveNotification(null);
    if (selectedId) {
      const next = new URLSearchParams(searchParams);
      next.delete('selected');
      setSearchParams(next, { replace: true });
    }
  };

  const getTargetAction = (item) => {
    const refType = String(item?.referenceType || '').toLowerCase();
    if (refType === 'interview') return { label: 'Go to Interviews', path: '/candidate/interviews' };
    if (refType === 'application') return { label: 'Go to Applications', path: '/candidate/applications' };
    if (refType === 'job') {
      return {
        label: 'View Job',
        path: item.referenceId ? `/candidate/jobs/${item.referenceId}` : '/candidate/jobs'
      };
    }
    if (refType === 'profile') return { label: 'Go to Profile', path: '/candidate/profile' };
    if (refType === 'resume') return { label: 'Go to Resume', path: '/candidate/resume' };
    return null;
  };

  return (
    <CandidateLayout>
      <div className="max-w-5xl mx-auto space-y-6 font-sans select-none">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-indigo-50 text-[#3B00FF] rounded-2xl">
                <Bell className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Notifications
              </h1>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#3B00FF] text-white text-xs font-extrabold">
                  {unreadCount} new
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1.5">
              Read all your job alerts, application updates, interview reminders, and announcements.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={refreshNotifications}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={markAllNotificationsAsRead}
              disabled={unreadCount === 0}
              className="px-4 py-2.5 rounded-xl bg-indigo-50 text-[#3B00FF] hover:bg-indigo-100 disabled:opacity-50 text-xs font-extrabold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <CheckCheck className="h-4 w-4" />
              <span>Mark all as read</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              filter === 'all'
                ? 'bg-[#3B00FF] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              filter === 'unread'
                ? 'bg-[#3B00FF] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {/* Notifications List */}
        {isLoadingNotifications ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
            <div className="h-8 w-8 rounded-full border-4 border-[#3B00FF] border-t-transparent animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">Loading notifications...</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-2">
            <Bell className="h-10 w-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-black text-slate-800">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </h3>
            <p className="text-xs font-medium text-slate-500">
              {filter === 'unread'
                ? 'You are all caught up!'
                : 'Updates about your applications, interviews, and announcements will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotifications.map((item) => {
              const target = getTargetAction(item);
              const isSelected = selectedId && String(selectedId) === String(item.id);
              return (
                <div role="button" tabIndex={0} onKeyDown={onActivateKey}
                  key={item.id}
                  onClick={() => handleOpenNotification(item)}
                  className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50/70 border-[#3B00FF] ring-2 ring-[#3B00FF]/15'
                      : item.is_read
                        ? 'bg-white border-slate-200 hover:border-slate-300'
                        : 'bg-indigo-50/40 border-[#3B00FF]/25 hover:border-[#3B00FF]/50'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      {getCategoryIcon(item.referenceType)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h3 className="text-sm font-black text-slate-900 break-words">
                            {item.title}
                          </h3>
                          {!item.is_read && (
                            <span className="h-2 w-2 rounded-full bg-[#3B00FF] shrink-0" />
                          )}
                        </div>
                        <span className="text-[11px] font-bold text-slate-400 shrink-0">
                          {item.timestamp}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm font-medium text-slate-600 mt-1.5 leading-relaxed whitespace-pre-wrap break-words">
                        {item.message}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenNotification(item);
                          }}
                          className="text-xs font-extrabold text-[#3B00FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>View Full Message</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>

                        {target && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!item.is_read) markNotificationAsRead(item.id);
                              navigate(target.path);
                            }}
                            className="text-xs font-extrabold text-slate-700 hover:text-[#3B00FF] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>{target.label}</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Full Notification Reader Modal for Large Content */}
        {activeNotification && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
            <div className="bg-white rounded-3xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
              <div className="flex items-start justify-between gap-4 p-6 border-b border-slate-100">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                    {getCategoryIcon(activeNotification.referenceType)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-black text-slate-900 break-words">
                      {activeNotification.title}
                    </h2>
                    <p className="text-xs font-bold text-slate-400 mt-0.5">
                      {activeNotification.timestamp}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Close notification details"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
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
                {getTargetAction(activeNotification) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = getTargetAction(activeNotification);
                      handleCloseModal();
                      navigate(target.path);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold hover:bg-[#3000D6] transition-colors cursor-pointer"
                  >
                    {getTargetAction(activeNotification).label}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-extrabold hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </CandidateLayout>
  );
}
