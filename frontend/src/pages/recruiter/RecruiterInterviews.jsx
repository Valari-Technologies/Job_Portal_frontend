import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, XCircle, X } from 'lucide-react';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterInterviewsHeader from '../../components/recruiter/interviews/RecruiterInterviewsHeader';
import RecruiterInterviewCalendar from '../../components/recruiter/interviews/RecruiterInterviewCalendar';
import RecruiterInterviewWeeklySummary from '../../components/recruiter/interviews/RecruiterInterviewWeeklySummary';
import RecruiterInterviewCard from '../../components/recruiter/interviews/RecruiterInterviewCard';
import RecruiterInterviewEmptyState from '../../components/recruiter/interviews/RecruiterInterviewEmptyState';
import RecruiterInterviewDetailsModal from '../../components/recruiter/interviews/RecruiterInterviewDetailsModal';
import usePageLoad, { assertLoaded } from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import { showAlert, showConfirm } from '../../utils/dialog';
import {
  getRecruiterInterviewsData,
  updateInterviewStatusService,
  bulkUpdateInterviewsService,
  fetchRecruiterInterviewsFromApi
} from '../../services/recruiter/recruiterInterviewsService';

export default function RecruiterInterviews() {
  const [data, setData] = useState(() => getRecruiterInterviewsData());
  const [selectedDate, setSelectedDate] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [modeFilter, setModeFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [selectedInterview, setSelectedInterview] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedIds, setSelectedIds] = useState([]);
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
  const [showBulkReschedule, setShowBulkReschedule] = useState(false);
  const [bulkDate, setBulkDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [bulkTime, setBulkTime] = useState('10:00');
  const [bulkFeedback, setBulkFeedback] = useState(null);

  const { status, retry } = usePageLoad(async () => {
    setData(assertLoaded(await fetchRecruiterInterviewsFromApi()));
  });

  const summary = data?.summary || { completed: 0, upcoming: 0, rescheduled: 0 };
  const interviews = useMemo(() => data?.interviews || [], [data]);

  // The dashboard sends ?open=<id> to show one interview straight away.
  const openId = searchParams.get('open');
  const openFromLink = openId ? interviews.find(i => String(i.id) === openId) : null;
  const shownInterview = selectedInterview || openFromLink;
  const closeDetails = () => {
    setSelectedInterview(null);
    if (openId) setSearchParams({}, { replace: true });
  };

  const toLocalYmd = (dateObj) => {
    if (!dateObj) return '';
    const d = new Date(dateObj);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const selectedDateStr = toLocalYmd(selectedDate);

  const uniqueRoles = useMemo(() => {
    const set = new Set();
    interviews.forEach((i) => {
      if (i.status !== 'CANCELLED' && (i.job?.title || i.jobTitle)) {
        set.add(i.job?.title || i.jobTitle);
      }
    });
    return Array.from(set);
  }, [interviews]);

  const interviewDates = useMemo(() => {
    return interviews
      .filter((i) => i.status !== 'CANCELLED' && i.scheduled_date)
      .map((i) => String(i.scheduled_date).slice(0, 10));
  }, [interviews]);

  const activeFiltersCount =
    (modeFilter !== 'ALL' ? 1 : 0) +
    (roleFilter !== 'ALL' ? 1 : 0) +
    (selectedDateStr ? 1 : 0);

  const filteredInterviews = useMemo(() => {
    return interviews.filter((i) => {
      if (i.status === 'CANCELLED') return false;
      if (modeFilter !== 'ALL' && String(i.interview_type || '').toUpperCase() !== modeFilter) {
        return false;
      }
      const roleTitle = i.job?.title || i.jobTitle || '';
      if (roleFilter !== 'ALL' && roleTitle !== roleFilter) {
        return false;
      }
      if (selectedDateStr && String(i.scheduled_date || '').slice(0, 10) !== selectedDateStr) {
        return false;
      }
      return true;
    });
  }, [interviews, modeFilter, roleFilter, selectedDateStr]);

  const upcomingInterviews = filteredInterviews.filter(i => !i.isPast && i.status !== 'COMPLETED');
  const pastInterviews = filteredInterviews.filter(i => i.isPast || i.status === 'COMPLETED');

  const upcomingIds = upcomingInterviews.map(i => String(i.id));
  const allUpcomingSelected = upcomingIds.length > 0 && upcomingIds.every(id => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allUpcomingSelected) {
      setSelectedIds([]);
      setShowBulkReschedule(false);
    } else {
      setSelectedIds(upcomingIds);
    }
  };

  const toggleSelectOne = (id) => {
    const sid = String(id);
    setSelectedIds(prev => (prev.includes(sid) ? prev.filter(x => x !== sid) : [...prev, sid]));
  };

  const confirmCancel = (count) => showConfirm(
    count === 1 ? 'Cancel this interview? The candidate will be informed.' : `Cancel ${count} interviews? The candidates will be informed.`,
    { title: 'Cancel interview?', confirmLabel: 'Yes, cancel', cancelLabel: 'Keep', danger: true },
  );

  const handleBulkCancel = async () => {
    if (selectedIds.length === 0 || isBulkSubmitting) return;
    if (!await confirmCancel(selectedIds.length)) return;
    setIsBulkSubmitting(true);
    setBulkFeedback(null);
    const res = await bulkUpdateInterviewsService({
      interviewIds: selectedIds,
      action: 'CANCEL'
    });
    setData(getRecruiterInterviewsData());
    setSelectedIds([]);
    setShowBulkReschedule(false);
    setIsBulkSubmitting(false);
    if (!res.success) {
      setBulkFeedback(res.message || 'Failed to cancel selected interviews.');
    }
  };

  const handleBulkReschedule = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0 || !bulkDate || isBulkSubmitting) return;
    setIsBulkSubmitting(true);
    setBulkFeedback(null);
    const res = await bulkUpdateInterviewsService({
      interviewIds: selectedIds,
      action: 'RESCHEDULE',
      scheduledDate: bulkDate,
      scheduledTime: bulkTime
    });
    setData(getRecruiterInterviewsData());
    setSelectedIds([]);
    setShowBulkReschedule(false);
    setIsBulkSubmitting(false);
    if (!res.success) {
      setBulkFeedback(res.message || 'Failed to reschedule selected interviews.');
    }
  };

  const handleUpdateStatus = async (id, status, result, notes) => {
    if (status === 'CANCELLED' && !await confirmCancel(1)) return;
    try {
      const res = await updateInterviewStatusService(id, status, result, notes);
      if (!res.success) {
        showAlert(res.message);
        return;
      }
      setData(getRecruiterInterviewsData());
      setSelectedIds(prev => prev.filter(x => x !== String(id)));
      closeDetails();
    } catch (err) {
      console.error("Failed to update interview", err);
      showAlert("Could not update the interview. Please check your connection and try again.");
    }
  };

  if (status !== 'ready') {
    return (
      <RecruiterLayout activeTab="interviews">
        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto">
          {status === 'loading'
            ? <PageLoading label="Loading interviews..." />
            : <PageError title="We couldn't load your interviews" onRetry={retry} />}
        </main>
      </RecruiterLayout>
    );
  }

  return (
    <RecruiterLayout activeTab="interviews">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* 1. Header */}
        <RecruiterInterviewsHeader
          onToggleFilters={() => setShowFilters((v) => !v)}
          activeFiltersCount={activeFiltersCount}
        />

        {/* Filter Bar */}
        {(showFilters || activeFiltersCount > 0) && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="interview-mode-filter" className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Interview Mode
                </label>
                <select
                  id="interview-mode-filter"
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  <option value="ALL">All Modes</option>
                  <option value="ONLINE">Online</option>
                  <option value="IN_PERSON">In Person</option>
                  <option value="PHONE">Phone</option>
                </select>
              </div>

              <div>
                <label htmlFor="interview-role-filter" className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Job Role
                </label>
                <select
                  id="interview-role-filter"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  <option value="ALL">All Roles</option>
                  {uniqueRoles.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              {selectedDateStr && (
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-800">
                  <span>Date: {selectedDateStr}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    className="text-indigo-600 hover:text-indigo-900 cursor-pointer"
                    aria-label="Clear date filter"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setModeFilter('ALL');
                  setRoleFilter('ALL');
                  setSelectedDate(null);
                }}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        )}

        {/* 2. Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Main Column: Date-Grouped Interviews or Empty State */}
          <div className="lg:col-span-2 space-y-6">
            {/* Upcoming & Past Sessions Sections */}
            {upcomingInterviews.length === 0 && pastInterviews.length === 0 ? (
              <RecruiterInterviewEmptyState />
            ) : (
              <div className="space-y-6">
                {upcomingInterviews.length > 0 && (
                  <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <span>Upcoming Scheduled Interviews</span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-black">
                      {upcomingInterviews.length}
                    </span>
                  </h2>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-indigo-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allUpcomingSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span>Select All</span>
                  </label>
                </div>

                {selectedIds.length > 0 && (
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-indigo-900">
                        {selectedIds.length} interview{selectedIds.length === 1 ? '' : 's'} selected
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBulkSubmitting}
                          onClick={() => setShowBulkReschedule(v => !v)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          <span>Reschedule Selected</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBulkSubmitting}
                          onClick={handleBulkCancel}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>{isBulkSubmitting ? 'Updating...' : 'Cancel Selected'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setSelectedIds([]); setShowBulkReschedule(false); }}
                          className="px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    {showBulkReschedule && (
                      <form onSubmit={handleBulkReschedule} className="flex flex-wrap items-end gap-2.5 pt-2 border-t border-indigo-200/80">
                        <div>
                          <label className="text-[11px] font-bold text-slate-700 block mb-1">New Date</label>
                          <input
                            type="date"
                            required
                            value={bulkDate}
                            onChange={(e) => setBulkDate(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-slate-700 block mb-1">New Time</label>
                          <input
                            type="time"
                            required
                            value={bulkTime}
                            onChange={(e) => setBulkTime(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={isBulkSubmitting}
                          className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isBulkSubmitting ? 'Saving...' : 'Confirm Reschedule'}
                        </button>
                      </form>
                    )}

                    {bulkFeedback && (
                      <p className="text-xs font-bold text-red-600">{bulkFeedback}</p>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  {upcomingInterviews.map((inv) => (
                    <RecruiterInterviewCard
                      key={inv.id}
                      interview={inv}
                      isPastSession={false}
                      selectable={true}
                      isSelected={selectedIds.includes(String(inv.id))}
                      onToggleSelect={toggleSelectOne}
                      onClickDetails={(i) => setSelectedInterview(i)}
                    />
                  ))}
                </div>
                  </div>
                )}

                {pastInterviews.length > 0 && (
                  <div className="space-y-4">
                    <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <span>Past & Completed Interviews</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-black">
                        {pastInterviews.length}
                      </span>
                    </h2>
                    <div className="space-y-3">
                      {pastInterviews.map((inv) => (
                        <RecruiterInterviewCard
                          key={inv.id}
                          interview={inv}
                          isPastSession={true}
                          selectable={false}
                          onClickDetails={(i) => setSelectedInterview(i)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Calendar & Weekly Summary */}
          <div className="space-y-6">
            <RecruiterInterviewCalendar
              selectedDate={selectedDate}
              onSelectDate={(d) => {
                setSelectedDate(d);
                setSelectedIds([]);
                setShowBulkReschedule(false);
              }}
              interviewDates={interviewDates}
            />
            <RecruiterInterviewWeeklySummary summary={summary} />
          </div>

        </div>

        {/* Full-Width Past Sessions Section */}
        {pastInterviews.length > 0 && (
          <div className="space-y-4 pt-6 border-t border-slate-150">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <span>Past Sessions</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold">
                  {pastInterviews.length} Completed
                </span>
              </h2>
              <span className="text-xs font-semibold text-slate-400">
                Awaiting evaluation or concluded
              </span>
            </div>
            <div className="space-y-3">
              {pastInterviews.map((inv) => (
                <RecruiterInterviewCard
                  key={inv.id}
                  interview={inv}
                  isPastSession={true}
                  onClickDetails={(i) => setSelectedInterview(i)}
                />
              ))}
            </div>
          </div>
        )}

        {/* 3. Interview Details Modal */}
        {shownInterview && (
          <RecruiterInterviewDetailsModal
            interview={shownInterview}
            onClose={closeDetails}
            onUpdateStatus={handleUpdateStatus}
          />
        )}
      </main>
    </RecruiterLayout>
  );
}
