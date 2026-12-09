import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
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

  useEffect(() => {
    Promise.all([
      fetchRecruiterApplicationsFromApi(),
      fetchRecruiterInterviewsFromApi(),
    ]).then(() => {
      const fresh = getRecruiterInterviewsData();
      if (fresh?.eligibleApplications) {
        setEligibleApplications(fresh.eligibleApplications);
      }
    });
  }, []);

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
