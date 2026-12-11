import { useState, useEffect } from 'react';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterApplicationsHeader from '../../components/recruiter/applications/RecruiterApplicationsHeader';
import ApplicationMetrics from '../../components/recruiter/applications/ApplicationMetrics';
import ApplicationFilters from '../../components/recruiter/applications/ApplicationFilters';
import ApplicationGrid from '../../components/recruiter/applications/ApplicationGrid';
import ApplicationDetailsDrawer from '../../components/recruiter/applications/ApplicationDetailsDrawer';
import ApplicationBulkBar from '../../components/recruiter/applications/ApplicationBulkBar';
import { 
  getRecruiterApplicationsData, 
  updateApplicationStatusService,
  fetchRecruiterApplicationsFromApi,
  bulkUpdateApplicationStatusService,
  exportRecruiterApplicationsService 
} from '../../services/recruiter/recruiterApplicationsService';

export default function RecruiterApplications() {
  const [data, setData] = useState(() => getRecruiterApplicationsData());
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedJobId, setSelectedJobId] = useState('ALL');
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [checkedIds, setCheckedIds] = useState([]);
  const [notice, setNotice] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    fetchRecruiterApplicationsFromApi().then(freshData => {
      if (freshData) {
        setData(freshData);
        setSelectedApplication(prev => {
          if (!prev) return null;
          const updated = freshData.applications?.find(a => String(a.id) === String(prev.id));
          return updated || prev;
        });
      }
    });
  }, []);

  const metrics = data?.metrics || { total_active: 0, conversion_rate: null, average_time_to_hire_days: null };
  const statuses = data?.filters?.statuses || [];
  const jobs = data?.filters?.jobs || [];
  const applications = data?.applications || [];
  const pagination = data?.pagination || { current_page: 1, total_pages: 1, total_items: 0, page_size: 12 };

  const handleUpdateStatus = async (appId, newStatus) => {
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
      }
    } catch (err) {
      console.error("Failed to update status", err);
      setData(prev => ({ ...prev, applications: previousApps }));
      setSelectedApplication(previousSelected);
    }
  };

  const handlePageChange = (page) => {
    setData(prev => ({
      ...prev,
      pagination: { ...prev.pagination, current_page: page }
    }));
  };

  const selectedJob = jobs.find(j => (j.id === selectedJobId || j.value === selectedJobId));

  const filteredApplications = applications.filter(app => {
    if (selectedStatus !== 'ALL' && app.status !== selectedStatus) return false;
    if (selectedJobId !== 'ALL') {
      const appJobId = String(app.job?.id || app.job_id || '');
      if (appJobId !== String(selectedJobId)) return false;
    }
    return true;
  });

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
    const updated = new Set(res.updatedIds);
    setData(prev => ({
      ...prev,
      applications: (prev.applications || []).map(app =>
        updated.has(String(app.id)) ? { ...app, status: newStatus } : app
      ),
    }));
    setCheckedIds([]);
    const done = `${res.updatedIds.length} applicant(s) ${newStatus === 'REJECTED' ? 'rejected' : 'shortlisted'}.`;
    const skipped = res.skippedCount ? ` ${res.skippedCount} skipped because of their current status.` : '';
    setNotice({ type: 'success', text: done + skipped });
  };

  const handleExport = async () => {
    setIsExporting(true);
    setNotice(null);
    const res = await exportRecruiterApplicationsService({ status: selectedStatus, jobId: selectedJobId, ids: selectedIds });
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
          selectedCount={selectedIds.length}
        />

        <ApplicationBulkBar
          total={filteredApplications.length}
          selectedCount={selectedIds.length}
          onToggleAll={toggleSelectAll}
          onClear={() => setCheckedIds([])}
          onBulkStatus={handleBulkStatus}
          isBusy={isBusy}
          notice={notice}
        />

        {/* 4. Applications Grid / Empty State */}
        <ApplicationGrid 
          applications={filteredApplications}
          pagination={pagination}
          onPageChange={handlePageChange}
          onViewDetails={(app) => setSelectedApplication(app)}
          onUpdateStatus={handleUpdateStatus}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />

        {/* 5. Details Drawer */}
        {selectedApplication && (
          <ApplicationDetailsDrawer 
            application={selectedApplication}
            onClose={() => setSelectedApplication(null)}
            onUpdateStatus={handleUpdateStatus}
            onNoteAdded={handleNoteAdded}
          />
        )}
      </main>
    </RecruiterLayout>
  );
}
