import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import JobDetailsForm from '../../components/recruiter/jobs/create/JobDetailsForm';
import { JobWizardProvider } from '../../components/recruiter/jobs/create/JobWizardProvider';
import { getRecruiterJobForEdit } from '../../services/recruiter/recruiterJobsService';

export default function RecruiterEditJob() {
  const { jobId } = useParams();
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    getRecruiterJobForEdit(jobId).then(res => {
      if (active) setResult({ ...res, jobId });
    });
    return () => { active = false; };
  }, [jobId]);

  const current = result?.jobId === jobId ? result : null;

  return (
    <RecruiterLayout activeTab="jobs">
      <main className="p-4 md:p-8 max-w-5xl w-full mx-auto space-y-6">
        <div className="border-b border-slate-150 pb-4">
          <h1 className="text-2xl md:text-3xl font-black text-indigo-950 tracking-tight">Edit Job</h1>
          <p className="text-sm font-medium text-slate-450 mt-1">
            {current?.data?.edit_needs_review
              ? 'This job is live. Saving changes will send it for admin approval again.'
              : 'Update the details of this vacancy.'}
          </p>
        </div>

        {!current && <p className="text-sm font-semibold text-slate-500">Loading job...</p>}
        {current && !current.success && (
          <p className="p-3.5 rounded-xl border text-xs font-extrabold bg-rose-50 border-rose-200 text-rose-800">
            {current.message}
          </p>
        )}
        {current?.success && current.data.edit_needs_review && (
          <div className="p-4 rounded-xl border bg-amber-50 border-amber-200 text-amber-900 text-xs font-bold space-y-1">
            <p className="font-black">Heads up: this job will go back to review</p>
            <p className="font-semibold">
              When you save, the job is taken off the candidate listing until an admin approves it again.
              Applications you already received stay safe.
            </p>
          </div>
        )}
        {current?.success && current.data.rejection_reason && (
          <div className="p-4 rounded-xl border bg-rose-50 border-rose-200 text-rose-900 text-xs font-bold space-y-1">
            <p className="font-black">Why this job was rejected</p>
            <p className="font-semibold">{current.data.rejection_reason}</p>
          </div>
        )}
        {current?.success && (
          <JobWizardProvider key={jobId} initialDetails={current.data.form}>
            <JobDetailsForm editJobId={jobId} editNeedsReview={Boolean(current.data.edit_needs_review)} />
          </JobWizardProvider>
        )}
      </main>
    </RecruiterLayout>
  );
}
