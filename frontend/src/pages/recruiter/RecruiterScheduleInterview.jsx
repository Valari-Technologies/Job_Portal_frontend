import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import usePageLoad, { assertLoaded } from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterInterviewForm from '../../components/recruiter/interviews/RecruiterInterviewForm';
import { fetchRecruiterInterviewsFromApi, getRecruiterInterviewsData } from '../../services/recruiter/recruiterInterviewsService';
import { fetchRecruiterApplicationsFromApi } from '../../services/recruiter/recruiterApplicationsService';

export default function RecruiterScheduleInterview() {
  const [searchParams] = useSearchParams();
  const preselectedApplicationId = searchParams.get('application_id');

  const [eligibleApplications, setEligibleApplications] = useState(
    () => getRecruiterInterviewsData()?.eligibleApplications || []
  );

  const { status, retry } = usePageLoad(async () => {
    const [apps, interviews] = await Promise.all([
      fetchRecruiterApplicationsFromApi(),
      fetchRecruiterInterviewsFromApi(),
    ]);
    assertLoaded(apps);
    assertLoaded(interviews);
    setEligibleApplications(getRecruiterInterviewsData()?.eligibleApplications || []);
  });

  if (status !== 'ready') {
    return (
      <RecruiterLayout activeTab="interviews">
        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto">
          {status === 'loading'
            ? <PageLoading label="Loading applicants..." />
            : <PageError title="We couldn't load your applicants" onRetry={retry} />}
        </main>
      </RecruiterLayout>
    );
  }

  return (
    <RecruiterLayout activeTab="interviews">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        <RecruiterInterviewForm 
          eligibleApplications={eligibleApplications}
          preselectedApplicationId={preselectedApplicationId}
        />
      </main>
    </RecruiterLayout>
  );
}
