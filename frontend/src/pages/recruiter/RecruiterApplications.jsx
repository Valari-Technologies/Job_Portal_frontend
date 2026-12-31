import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterApplicationsHeader from '../../components/recruiter/applications/RecruiterApplicationsHeader';
import ApplicationMetrics from '../../components/recruiter/applications/ApplicationMetrics';
import ApplicationFilters from '../../components/recruiter/applications/ApplicationFilters';
import ApplicationGrid from '../../components/recruiter/applications/ApplicationGrid';
import ApplicationKanbanBoard from '../../components/recruiter/applications/ApplicationKanbanBoard';
import { columnLabel } from '../../components/recruiter/applications/kanbanRules';
import ApplicationDetailsDrawer from '../../components/recruiter/applications/ApplicationDetailsDrawer';
import usePageLoad, { assertLoaded } from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import ApplicationBulkBar from '../../components/recruiter/applications/ApplicationBulkBar';
import { fetchUnreadMessages, sendBulkMessage } from '../../services/engagementService';
import { 
  getRecruiterApplicationsData, 
  updateApplicationStatusService,
  fetchRecruiterApplicationsFromApi,
  bulkUpdateApplicationStatusService,
  exportRecruiterApplicationsService 
} from '../../services/recruiter/recruiterApplicationsService';

const VIEW_STORAGE_KEY = 'tnjobz_recruiter_applications_view';

function readSavedView() {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'board' ? 'board' : 'list';
  } catch {
    return 'list';
  }
}

export default function RecruiterApplications() {
  const [data, setData] = useState(() => getRecruiterApplicationsData());
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedJobId, setSelectedJobId] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [minMatch, setMinMatch] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [checkedIds, setCheckedIds] = useState([]);
  const [notice, setNotice] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [viewMode, setViewMode] = useState(readSavedView);
  const [scheduleOnOpen, setScheduleOnOpen] = useState(false);
  const [unread, setUnread] = useState({});
  const [searchParams, setSearchParams] = useSearchParams();
  // Set when a notification linked here for one application.
  const [openId] = useState(() => searchParams.get('open'));

  useEffect(() => {
    let active = true;
    fetchUnreadMessages().then((res) => {
      if (active && res.success) setUnread(res.data.unread);
    });
    return () => { active = false; };
  }, []);

  // An offer was sent or withdrawn: show it, and the Selected status a new offer sets.
  const handleOfferChanged = (appId, change) => {
    const apply = (app) => (String(app.id) === String(appId) ? { ...app, offer: change.offer, ...(change.status ? { status: change.status } : {}) } : app);
    setData((prev) => ({ ...prev, applications: (prev.applications || []).map(apply) }));
    setSelectedApplication((prev) => (prev ? apply(prev) : prev));
  };

  const handleFeedbackChanged = (appId, summary) => {
    const apply = (app) => (String(app.id) === String(appId) ? { ...app, feedback_summary: summary } : app);
    setData((prev) => ({ ...prev, applications: (prev.applications || []).map(apply) }));
    setSelectedApplication((prev) => (prev ? apply(prev) : prev));
  };

  const handleMessagesRead = (appId) => setUnread((prev) => {
    if (!prev[appId]) return prev;
    const next = { ...prev };
    delete next[appId];
    return next;
  });

  const { status, retry } = usePageLoad(async () => {
    const freshData = assertLoaded(await fetchRecruiterApplicationsFromApi());
    setData(freshData);
    setSelectedApplication(prev => {
      if (!prev) return freshData.applications?.find(a => String(a.id) === openId) || null;
      const updated = freshData.applications?.find(a => String(a.id) === String(prev.id));
      return updated || prev;
    });
    if (openId) setSearchParams({}, { replace: true });
  });

  const metrics = data?.metrics || { total_active: 0, conversion_rate: null, average_time_to_hire_days: null };
  const statuses = data?.filters?.statuses || [];
  const jobs = data?.filters?.jobs || [];
  const applications = data?.applications || [];

  const handleViewModeChange = (mode) => {
    setViewMode(mode);
    setNotice(null);
    try { localStorage.setItem(VIEW_STORAGE_KEY, mode); } catch { /* browser storage is optional */ }
  };

  const closeDrawer = () => {
    setSelectedApplication(null);
    setScheduleOnOpen(false);
  };

  // The top numbers are worked out by the server, so ask it again after a change.
  const refreshMetrics = async () => {
    const fresh = await fetchRecruiterApplicationsFromApi();
    if (fresh && !fresh.loadFailed && fresh.metrics) setData((prev) => ({ ...prev, metrics: fresh.metrics }));
  };

  const handleUpdateStatus = async (appId, rawStatus) => {
    const newStatus = rawStatus === 'VIEWED' ? 'UNDER_REVIEW' : rawStatus;
    const previousApps = data?.applications || [];
    const previousSelected = selectedApplication;

    setData(prev => ({
      ...prev,
      applications: (prev.applications || []).map(app =>
        String(app.id) === String(appId) ? { ...app, status: newStatus } : app
      ),
    }));
    if (selectedApplication && String(selectedApplication.id) === String(appId)) {
      setSelectedApplication(prev => ({ ...prev, status: newStatus }));
    }

    try {
      setNotice(null);
      const res = await updateApplicationStatusService(appId, newStatus);
      if (res && res.success === false) {
        setNotice({ type: 'error', text: res.message });
        setData(prev => ({ ...prev, applications: previousApps }));
        setSelectedApplication(previousSelected);
        return false;
      }
      refreshMetrics();
      return true;
    } catch (err) {
      console.error("Failed to update status", err);
      setData(prev => ({ ...prev, applications: previousApps }));
      setSelectedApplication(previousSelected);
      return false;
    }
  };

  // A card was dropped on (or moved to) another column of the board.
  const handleBoardMove = async (app, target) => {
    const name = app.candidate?.full_name || 'Applicant';
    if (target === 'INTERVIEW') {
      // An interview needs a date, so open the schedule form instead.
      setNotice({ type: 'success', text: `Schedule the interview for ${name} to move them to Interview.` });
      setScheduleOnOpen(true);
      setSelectedApplication(app);
      return;
    }
    const ok = await handleUpdateStatus(app.id, target);
    if (ok) setNotice({ type: 'success', text: `${name} moved to ${columnLabel(target)}. They have been informed.` });
  };

  const selectedJob = selectedJobId === 'ALL' ? null : jobs.find(j => (j.id === selectedJobId || j.value === selectedJobId));

  const isBoard = viewMode === 'board';
  // The board shows every stage, so the status filter only applies to the list.
  const effectiveStatus = isBoard ? 'ALL' : selectedStatus;

  const query = searchText.trim().toLowerCase();
  const filteredApplications = applications.filter(app => {
    if (effectiveStatus !== 'ALL' && app.status !== effectiveStatus) return false;
    if (selectedJobId !== 'ALL') {
      const appJobId = String(app.job?.id || app.job_id || '');
      if (appJobId !== String(selectedJobId)) return false;
    }
    // An applicant without a score cannot be said to reach a minimum.
    if (minMatch && !(app.match_score >= minMatch)) return false;
    if (query) {
      const c = app.candidate || {};
      const haystack = [c.full_name, c.email, c.phone, c.headline, app.job?.title, ...(c.skills || [])]
        .map((v) => String(v || '').toLowerCase()).join(' | ');
      if (!query.split(/\s+/).every((word) => haystack.includes(word))) return false;
    }
    return true;
  });

  // The server sends newest first. By match, those without a score go last.
  if (sortBy === 'match') filteredApplications.sort((a, b) => (b.match_score ?? -1) - (a.match_score ?? -1));

  // Only ticked applicants that are still on screen count.
  const selectedIds = filteredApplications.map(app => String(app.id)).filter(id => checkedIds.includes(id));

  const toggleSelect = (id) => {
    const key = String(id);
    setCheckedIds(prev => (prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]));
  };

  const toggleSelectAll = () => {
    setCheckedIds(selectedIds.length === filteredApplications.length ? [] : filteredApplications.map(app => String(app.id)));
  };

  const handleBulkStatus = async (newStatus) => {
    setIsBusy(true);
    setNotice(null);
    const res = await bulkUpdateApplicationStatusService(selectedIds, newStatus);
    setIsBusy(false);
    if (!res.success) {
      setNotice({ type: 'error', text: res.message });
      return;
    }
    const label = { REJECTED: 'rejected', SHORTLISTED: 'shortlisted', UNDER_REVIEW: 'moved to Under Review' }[newStatus] || 'updated';
    const stageName = { REJECTED: 'Rejected', SHORTLISTED: 'Shortlisted', UNDER_REVIEW: 'Under Review' }[newStatus] || 'that stage';
    if (!res.updatedIds.length) {
      setNotice({ type: 'error', text: `No change made. The selected applicant(s) are already ${stageName} or cannot be moved there from their current stage.` });
      return;
    }
    const updated = new Set(res.updatedIds);
    setData(prev => ({
      ...prev,
      applications: (prev.applications || []).map(app =>
        updated.has(String(app.id)) ? { ...app, status: newStatus } : app
      ),
    }));
    setCheckedIds([]);
    refreshMetrics();
    const done = `${res.updatedIds.length} applicant(s) ${label}.`;
    const skipped = res.skippedCount ? ` ${res.skippedCount} skipped because they are already ${stageName} or cannot be moved there.` : '';
    setNotice({ type: 'success', text: done + skipped });
  };

  const handleBulkMessage = async (message) => {
    setIsBusy(true);
    setNotice(null);
    const res = await sendBulkMessage(selectedIds, message);
    setIsBusy(false);
    if (!res.success) {
      setNotice({ type: 'error', text: res.message });
      return false;
    }
    const skipped = res.data.skipped_count ? ` ${res.data.skipped_count} withdrawn application(s) skipped.` : '';
    setNotice({ type: 'success', text: `Message sent to ${res.data.sent_count} applicant(s).${skipped}` });
    setCheckedIds([]);
    return true;
  };

  const handleExport = async () => {
    setIsExporting(true);
    setNotice(null);
    // With a match filter on, the file must hold only the applicants still listed.
    const listed = (minMatch || query) ? filteredApplications.map(app => String(app.id)) : [];
    const ids = !isBoard && selectedIds.length ? selectedIds : listed;
    const res = await exportRecruiterApplicationsService({ status: effectiveStatus, jobId: selectedJobId, ids });
    setIsExporting(false);
    if (!res.success) setNotice({ type: 'error', text: res.message });
  };

  const handleNoteAdded = (appId, note) => {
    const addNote = app => ({ ...app, recruiter_notes: [...(app.recruiter_notes || []), note] });
    setData(prev => ({
      ...prev,
      applications: (prev.applications || []).map(app => (String(app.id) === String(appId) ? addNote(app) : app)),
    }));
    setSelectedApplication(prev => (prev && String(prev.id) === String(appId) ? addNote(prev) : prev));
  };

  if (status !== 'ready') {
    return (
      <RecruiterLayout activeTab="applications">
        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto">
          {status === 'loading'
            ? <PageLoading label="Loading applications..." />
            : <PageError title="We couldn't load your applications" onRetry={retry} />}
        </main>
      </RecruiterLayout>
    );
  }

  return (
    <RecruiterLayout activeTab="applications">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* 1. Header */}
        <RecruiterApplicationsHeader selectedJobTitle={selectedJob?.title || selectedJob?.label} />

        {/* 2. Metrics Row */}
        <ApplicationMetrics metrics={metrics} />

        {/* 3. Filters & Controls */}
        <ApplicationFilters 
          selectedStatus={selectedStatus}
          setSelectedStatus={setSelectedStatus}
          selectedJobId={selectedJobId}
          setSelectedJobId={setSelectedJobId}
          statuses={statuses}
          jobs={jobs}
          onExport={handleExport}
          isExporting={isExporting}
          exportCount={filteredApplications.length}
          selectedCount={isBoard ? 0 : selectedIds.length}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          sortBy={sortBy}
          setSortBy={setSortBy}
          minMatch={minMatch}
          setMinMatch={setMinMatch}
          searchText={searchText}
          setSearchText={setSearchText}
        />

        {/* On the board there is nothing to tick, so only the notice shows. */}
        <ApplicationBulkBar
          total={isBoard ? 0 : filteredApplications.length}
          selectedCount={selectedIds.length}
          onToggleAll={toggleSelectAll}
          onClear={() => setCheckedIds([])}
          onBulkStatus={handleBulkStatus}
          onBulkMessage={handleBulkMessage}
          isBusy={isBusy}
          notice={notice}
        />

        {/* 4. Applications Grid / Empty State */}
        {isBoard ? (
          <ApplicationKanbanBoard
            applications={filteredApplications}
            onViewDetails={(app) => setSelectedApplication(app)}
            onMove={handleBoardMove}
            onNotice={setNotice}
          />
        ) : (
          <ApplicationGrid 
            key={`${effectiveStatus}|${selectedJobId}|${minMatch}|${sortBy}`}
            applications={filteredApplications}
            hasApplications={applications.length > 0}
            onViewDetails={(app) => setSelectedApplication(app)}
            onUpdateStatus={handleUpdateStatus}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            unread={unread}
          />
        )}

        {/* 5. Details Drawer */}
        {selectedApplication && (
          <ApplicationDetailsDrawer 
            key={selectedApplication.id}
            application={selectedApplication}
            startWithSchedule={scheduleOnOpen}
            onClose={closeDrawer}
            onUpdateStatus={handleUpdateStatus}
            onNoteAdded={handleNoteAdded}
            unreadCount={unread[selectedApplication.id] || 0}
            onMessagesRead={handleMessagesRead}
            onOfferChanged={handleOfferChanged}
            onFeedbackChanged={handleFeedbackChanged}
          />
        )}
      </main>
    </RecruiterLayout>
  );
}
