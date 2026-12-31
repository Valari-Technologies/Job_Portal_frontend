import { useState } from 'react';
import { useParams } from 'react-router-dom';
import usePageLoad, { assertLoaded } from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import CandidateDetailsHeader from '../../components/recruiter/candidates/details/CandidateDetailsHeader';
import CandidateProfileCard from '../../components/recruiter/candidates/details/CandidateProfileCard';
import CandidateSkillsCard from '../../components/recruiter/candidates/details/CandidateSkillsCard';
import CandidateExperienceCard from '../../components/recruiter/candidates/details/CandidateExperienceCard';
import CandidateEducationCard from '../../components/recruiter/candidates/details/CandidateEducationCard';
import CandidateTimelineCard from '../../components/recruiter/candidates/details/CandidateTimelineCard';
import CandidateInterviewFeedbackCard from '../../components/recruiter/candidates/details/CandidateInterviewFeedbackCard';
import { updateApplicationStatusService, fetchRecruiterApplicationsFromApi } from '../../services/recruiter/recruiterApplicationsService';
import { getCandidateDetailsData } from '../../services/recruiter/recruiterCandidatesService';

export default function RecruiterCandidateDetails() {
  const { candidateId, applicationId } = useParams();
  
  const [candidateData, setCandidateData] = useState(null);
  const [statusError, setStatusError] = useState('');

  const { status, retry } = usePageLoad(async () => {
    assertLoaded(await fetchRecruiterApplicationsFromApi());
    setCandidateData(await getCandidateDetailsData(candidateId, applicationId));
  });

  const handleUpdateStatus = async (newStatus) => {
    setStatusError('');
    const res = await updateApplicationStatusService(applicationId, newStatus);
    if (!res.success) {
      setStatusError(res.message);
      return;
    }
    setCandidateData(prev => ({
      ...prev,
      application_status: newStatus
    }));
  };

  if (status !== 'ready' || !candidateData) {
    return (
      <RecruiterLayout activeTab="applications">
        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto">
          {status === 'loading' && <PageLoading label="Loading candidate..." />}
          {status === 'error' && <PageError title="We couldn't load this candidate" onRetry={retry} />}
          {status === 'ready' && <p className="text-sm font-semibold text-slate-500">Candidate not found.</p>}
        </main>
      </RecruiterLayout>
    );
  }

  const { candidate, application_status, resume_url, skills, experiences, educations, history } = candidateData;

  return (
    <RecruiterLayout activeTab="applications">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* Header with Name, Current Stage & Dynamic Actions */}
        <CandidateDetailsHeader 
          candidateName={candidate.full_name}
          currentTitle={candidate.current_title}
          currentStage={application_status}
          onUpdateStatus={handleUpdateStatus}
        />

        {statusError && (
          <p className="p-3.5 rounded-xl border text-xs font-extrabold bg-rose-50 border-rose-200 text-rose-800">
            {statusError}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Profile Card & Top Skills */}
          <div className="space-y-6">
            <CandidateProfileCard candidate={candidate} resumeUrl={resume_url} />
            <CandidateSkillsCard skills={skills} />
          </div>

          {/* Right Column: Experience, Education, Timeline, Interview Feedback */}
          <div className="lg:col-span-2 space-y-6">
            <CandidateExperienceCard experiences={experiences} />
            <CandidateEducationCard educations={educations} />
            <CandidateTimelineCard history={history} />
            <CandidateInterviewFeedbackCard key={applicationId} applicationId={applicationId} />
          </div>
        </div>
      </main>
    </RecruiterLayout>
  );
}
