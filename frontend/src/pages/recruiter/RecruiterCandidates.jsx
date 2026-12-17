import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterCandidatesHeader from '../../components/recruiter/candidates/RecruiterCandidatesHeader';
import RecruiterCandidateFilters from '../../components/recruiter/candidates/RecruiterCandidateFilters';
import RecruiterCandidateGrid from '../../components/recruiter/candidates/RecruiterCandidateGrid';
import { getRecruiterCandidatesData } from '../../services/recruiter/recruiterCandidatesService';
import { fetchRecruiterApplicationsFromApi } from '../../services/recruiter/recruiterApplicationsService';

export default function RecruiterCandidates() {
  const [data, setData] = useState(() => getRecruiterCandidatesData());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterState, setFilterState] = useState({
    jobId: 'ALL',
    status: 'ALL',
    minExp: '',
    maxExp: '',
    location: ''
  });

  useEffect(() => {
    let mounted = true;
    fetchRecruiterApplicationsFromApi()
      .then(() => {
        if (mounted) {
          setData(getRecruiterCandidatesData());
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const allCandidates = data?.candidates || [];
  const jobs = data?.filters?.jobs || [];
  const statuses = data?.filters?.statuses || [];

  const filteredCandidates = useMemo(() => {
    return allCandidates.filter((item) => {
      if (filterState.jobId && filterState.jobId !== 'ALL') {
        if (String(item.applied_job_id || item.job?.id || '') !== String(filterState.jobId)) {
          return false;
        }
      }
      if (filterState.status && filterState.status !== 'ALL') {
        if (String(item.status || item.application_status || '').toUpperCase() !== String(filterState.status).toUpperCase()) {
          return false;
        }
      }
      const expYears = Number(item.candidate?.total_experience_years ?? 0);
      if (filterState.minExp !== '' && !Number.isNaN(Number(filterState.minExp))) {
        if (expYears < Number(filterState.minExp)) return false;
      }
      if (filterState.maxExp !== '' && !Number.isNaN(Number(filterState.maxExp))) {
        if (expYears > Number(filterState.maxExp)) return false;
      }
      if (filterState.location && filterState.location.trim()) {
        const loc = String(item.location || item.candidate?.location || '').toLowerCase();
        if (!loc.includes(filterState.location.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [allCandidates, filterState]);

  const pageSize = data?.pagination?.page_size || 12;
  const currentPage = data?.pagination?.current_page || 1;
  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCandidates = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCandidates.slice(start, start + pageSize);
  }, [filteredCandidates, safePage, pageSize]);

  const pagination = {
    current_page: safePage,
    total_pages: totalPages,
    total_items: filteredCandidates.length,
    page_size: pageSize
  };

  const handlePageChange = (page) => {
    setData(prev => ({
      ...prev,
      pagination: { ...prev.pagination, current_page: page }
    }));
  };

  const activeFiltersCount = Object.values(filterState).filter(val => val && val !== 'ALL').length;

  return (
    <RecruiterLayout activeTab="candidates">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* 1. Header with Filters Button (NO Add Candidate button!) */}
        <RecruiterCandidatesHeader 
          onToggleFilters={() => setFiltersOpen(true)}
          activeFiltersCount={activeFiltersCount}
        />

        <Link to="/recruiter/candidate-search" className="inline-flex w-fit items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0]">
          Find New Candidates
        </Link>

        {/* 2. Candidates Grid / Empty State */}
        <RecruiterCandidateGrid 
          candidates={paginatedCandidates}
          pagination={pagination}
          onPageChange={handlePageChange}
        />

        {/* 3. Filter Drawer Panel */}
        <RecruiterCandidateFilters 
          isOpen={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          filterState={filterState}
          setFilterState={setFilterState}
          jobs={jobs}
          statuses={statuses}
        />
      </main>
    </RecruiterLayout>
  );
}
