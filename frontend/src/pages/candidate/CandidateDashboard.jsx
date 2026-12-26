import { useEffect, useState } from 'react';
import CandidateLayout from '../../components/candidate/layout/CandidateLayout';
import CandidateGreeting from '../../components/candidate/dashboard/CandidateGreeting';
import CandidateSearch from '../../components/candidate/dashboard/CandidateSearch';
import CandidateProfileCompletion from '../../components/candidate/dashboard/CandidateProfileCompletion';
import RecommendedJobs from '../../components/candidate/dashboard/RecommendedJobs';
import ResumeOptimizationCard from '../../components/candidate/dashboard/ResumeOptimizationCard';
import RecentApplications from '../../components/candidate/dashboard/RecentApplications';
import { getCandidateApplications } from '../../services/candidate/candidateApplicationsService';

export default function CandidateDashboard() {
  // Loaded once here: the mobile and desktop layouts each show a copy of the same list.
  const [recent, setRecent] = useState({ applications: [], isLoading: true, hasError: false });
  const [recentAttempt, setRecentAttempt] = useState(0);

  useEffect(() => {
    let isMounted = true;

    getCandidateApplications({ page: 1, pageSize: 5 })
      .then((res) => {
        if (isMounted) setRecent({ applications: res.applications || [], isLoading: false, hasError: false });
      })
      .catch((err) => {
        console.error('Failed to load recent applications:', err);
        if (isMounted) setRecent({ applications: [], isLoading: false, hasError: true });
      });

    return () => {
      isMounted = false;
    };
  }, [recentAttempt]);

  const retryRecent = () => {
    setRecent({ applications: [], isLoading: true, hasError: false });
    setRecentAttempt((n) => n + 1);
  };

  return (
    <CandidateLayout>
      <div className="space-y-6 sm:space-y-8 animate-fadeIn font-sans">
        
        {/* Top Header Row on Desktop: Candidate Greeting on Left */}
        <div className="hidden lg:flex lg:flex-row lg:items-center justify-between gap-4">
          <CandidateGreeting />
        </div>

        {/* Responsive Content Grid: Desktop 2 Columns (8 / 4), Mobile Stacked */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          
          {/* Main Left Column (Desktop 8 cols) */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6 sm:space-y-8 min-w-0">
            {/* Search Control */}
            <CandidateSearch />

            {/* Mobile Only: Profile Completion Card shown right after search on Mobile as per Mobile reference */}
            <div className="lg:hidden">
              <CandidateProfileCompletion />
            </div>

            {/* Recommended Jobs Section */}
            <RecommendedJobs />

            {/* Desktop Only: Recent Applications placed under Recommended Jobs to balance column heights */}
            <div className="hidden lg:block">
              <RecentApplications {...recent} onRetry={retryRecent} />
            </div>
          </div>

          {/* Right Supporting Column (Desktop 4 cols) */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-6 sm:space-y-8 min-w-0">
            {/* Desktop Only: Profile Completion Card */}
            <div className="hidden lg:block">
              <CandidateProfileCompletion />
            </div>

            {/* Resume Optimization Promotion Card */}
            <ResumeOptimizationCard />

            {/* Mobile Only: Recent Applications */}
            <div className="lg:hidden">
              <RecentApplications {...recent} onRetry={retryRecent} />
            </div>
          </div>

        </div>

      </div>
    </CandidateLayout>
  );
}
