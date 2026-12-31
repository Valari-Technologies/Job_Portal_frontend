import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterJobsHeader from '../../components/recruiter/jobs/RecruiterJobsHeader';
import RecruiterJobsFilters from '../../components/recruiter/jobs/RecruiterJobsFilters';
import RecruiterJobsMetrics from '../../components/recruiter/jobs/RecruiterJobsMetrics';
import RecruiterJobsList from '../../components/recruiter/jobs/RecruiterJobsList';
import { getRecruiterJobsData, fetchRecruiterJobsFromApi } from '../../services/recruiter/recruiterJobsService';
import usePageLoad, { assertLoaded } from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import { getRecruiterInterviewsData, fetchRecruiterInterviewsFromApi } from '../../services/recruiter/recruiterInterviewsService';

export default function RecruiterJobs() {
  const location = useLocation();
  // A message handed over by the page that sent us here (for example after saving an edit).
  const notice = location.state?.notice || '';
  const [data, setData] = useState(() => getRecruiterJobsData());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All Statuses');
  const [currentPage, setCurrentPage] = useState(1);

  // Cancelled interviews are not counted, the same as on the dashboard.
  const countInterviews = (result) =>
    (result?.interviews || []).filter(i => String(i.status || '').toUpperCase() !== 'CANCELLED').length;
  const [interviewCount, setInterviewCount] = useState(() => countInterviews(getRecruiterInterviewsData()));

  // After an action on a job the list is refreshed quietly; a failed refresh keeps what is shown.
  const reloadJobs = () => fetchRecruiterJobsFromApi().then(freshData => {
    if (freshData && !freshData.loadFailed) setData(freshData);
  });

  const { status, retry } = usePageLoad(async () => {
    const [jobs, interviews] = await Promise.all([fetchRecruiterJobsFromApi(), fetchRecruiterInterviewsFromApi()]);
    assertLoaded(jobs);
    assertLoaded(interviews);
    setData(jobs);
    setInterviewCount(countInterviews(interviews));
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedStatus]);

  const metrics = { ...(data?.metrics || { active_jobs: 0, total_applications: 0 }), interviews_scheduled: interviewCount };
  const allJobs = data?.jobs || [];

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const statusTarget = selectedStatus && selectedStatus !== 'All Statuses'
      ? selectedStatus.trim().toUpperCase().replace(/\s+/g, '_')
      : null;

    return allJobs.filter((job) => {
      if (q) {
        const idMatch = String(job.id || '').toLowerCase().includes(q);
        const titleMatch = String(job.title || '').toLowerCase().includes(q);
        const locMatch = String(job.location || '').toLowerCase().includes(q);
        const catMatch = String(job.category || '').toLowerCase().includes(q);
        if (!idMatch && !titleMatch && !locMatch && !catMatch) return false;
      }

      if (statusTarget) {
        const jobStatus = String(job.status || '').trim().toUpperCase().replace(/\s+/g, '_');
        const jobLabel = String(job.status_label || '').trim().toUpperCase().replace(/\s+/g, '_');
        if (jobStatus !== statusTarget && jobLabel !== statusTarget) return false;
      }

      return true;
    });
  }, [allJobs, searchQuery, selectedStatus]);

  const pageSize = data?.pagination?.page_size || 10;
  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedJobs = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredJobs.slice(start, start + pageSize);
  }, [filteredJobs, safePage, pageSize]);

  const pagination = {
    current_page: safePage,
    total_pages: totalPages,
    total_items: filteredJobs.length,
    page_size: pageSize
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  if (status !== 'ready') {
    return (
      <RecruiterLayout activeTab="jobs">
        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto">
          {status === 'loading'
            ? <PageLoading label="Loading your jobs..." />
            : <PageError title="We couldn't load your jobs" onRetry={retry} />}
        </main>
      </RecruiterLayout>
    );
  }

  return (
    <RecruiterLayout activeTab="jobs">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* 1. Header (Title, Subtitle & Post New Job button) */}
        <RecruiterJobsHeader />

        {notice && (
          <p className="p-3.5 rounded-xl border text-xs font-extrabold bg-amber-50 border-amber-200 text-amber-900">
            {notice}
          </p>
        )}

        {/* 2. Search & Filters Bar */}
        <RecruiterJobsFilters 
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedStatus={selectedStatus}
          setSelectedStatus={setSelectedStatus}
        />

        {/* 3. Metric Cards (Active Jobs, Total Applications, Interviews Scheduled) */}
        <RecruiterJobsMetrics metrics={metrics} />

        {/* 4. Jobs List or Empty State */}
        <RecruiterJobsList 
          jobs={paginatedJobs} 
          pagination={pagination} 
          onPageChange={handlePageChange} 
          onJobChanged={reloadJobs}
          isFiltered={allJobs.length > 0 && filteredJobs.length === 0}
        />
      </main>
    </RecruiterLayout>
  );
}
