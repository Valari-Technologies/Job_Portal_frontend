import { useState, useEffect } from 'react';
import { CalendarClock, XCircle } from 'lucide-react';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterInterviewsHeader from '../../components/recruiter/interviews/RecruiterInterviewsHeader';
import RecruiterInterviewCalendar from '../../components/recruiter/interviews/RecruiterInterviewCalendar';
import RecruiterInterviewWeeklySummary from '../../components/recruiter/interviews/RecruiterInterviewWeeklySummary';
import RecruiterInterviewCard from '../../components/recruiter/interviews/RecruiterInterviewCard';
import RecruiterInterviewEmptyState from '../../components/recruiter/interviews/RecruiterInterviewEmptyState';
import RecruiterInterviewDetailsModal from '../../components/recruiter/interviews/RecruiterInterviewDetailsModal';
import {
  getRecruiterInterviewsData,
  updateInterviewStatusService,
  bulkUpdateInterviewsService,
  fetchRecruiterInterviewsFromApi
} from '../../services/recruiter/recruiterInterviewsService';

export default function RecruiterInterviews() {
  const [data, setData] = useState(() => getRecruiterInterviewsData());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedInterview, setSelectedInterview] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
  const [showBulkReschedule, setShowBulkReschedule] = useState(false);
  const [bulkDate, setBulkDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [bulkTime, setBulkTime] = useState('10:00');
  const [bulkFeedback, setBulkFeedback] = useState(null);

  useEffect(() => {
    fetchRecruiterInterviewsFromApi().then(freshData => {
      if (freshData) setData(freshData);
    });
  }, []);

  const summary = data?.summary || { completed: 0, upcoming: 0, rescheduled: 0 };
  const interviews = data?.interviews || [];

  const upcomingInterviews = interviews.filter(i => !i.isPast && i.status !== 'COMPLETED' && i.status !== 'CANCELLED');
  const pastInterviews = interviews.filter(i => (i.isPast || i.status === 'COMPLETED') && i.status !== 'CANCELLED');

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

  const handleBulkCancel = async () => {
    if (selectedIds.length === 0 || isBulkSubmitting) return;
    setIsBulkSubmitting(true);
    setBulkFeedback(null);
    const res = await bulkUpdateInterviewsService({
      interviewIds: selectedIds,
      action: 'CANCEL',
      notes: 'Cancelled by recruiter'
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
      scheduledTime: bulkTime,
      notes: 'Rescheduled by recruiter'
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
    try {
      await updateInterviewStatusService(id, status, result, notes);
      setData(getRecruiterInterviewsData());
      setSelectedIds(prev => prev.filter(x => x !== String(id)));
      setSelectedInterview(null);
    } catch (err) {
      console.error("Failed to update interview", err);
    }
  };

  return (
    <RecruiterLayout activeTab="interviews">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* 1. Header */}
        <RecruiterInterviewsHeader onToggleFilters={() => {}} />

        {/* 2. Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Main Column: Date-Grouped Interviews or Empty State */}
          <div className="lg:col-span-2 space-y-6">
            {/* Upcoming Sessions Section */}
            {upcomingInterviews.length > 0 ? (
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
            ) : (
              <RecruiterInterviewEmptyState />
            )}

            {/* Past Sessions Section */}
            {pastInterviews.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-slate-150">
                <div className="flex items-center justify-between">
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
          </div>

          {/* Right Column: Calendar & Weekly Summary */}
          <div className="space-y-6">
            <RecruiterInterviewCalendar
              selectedDate={selectedDate}
              onSelectDate={(d) => setSelectedDate(d)}
            />
            <RecruiterInterviewWeeklySummary summary={summary} />
          </div>

        </div>

        {/* 3. Interview Details Modal */}
        {selectedInterview && (
          <RecruiterInterviewDetailsModal
            interview={selectedInterview}
            onClose={() => setSelectedInterview(null)}
            onUpdateStatus={handleUpdateStatus}
          />
        )}
      </main>
    </RecruiterLayout>
  );
}
