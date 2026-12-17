import { useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import JobPostingStepper from '../../components/recruiter/jobs/create/JobPostingStepper';
import JobDetailsForm from '../../components/recruiter/jobs/create/JobDetailsForm';
import JobTemplatePicker from '../../components/recruiter/jobs/create/JobTemplatePicker';
import { JobWizardProvider } from '../../components/recruiter/jobs/create/JobWizardProvider';

export default function RecruiterCreateJob() {
  const location = useLocation();
  const navigationType = useNavigationType();
  // A new posting starts empty. The unfinished form is kept only when coming back
  // to it (browser back or refresh, a Back/Edit button of a later step) or when
  // Duplicate/Repost filled it. Runs before the form below reads it.
  useState(() => {
    if (navigationType !== 'POP' && !location.state?.keepDraft) {
      sessionStorage.removeItem('tnjobz_wizard_job_details');
    }
  });
  // Bumped after a template is chosen so the form starts again from it.
  const [version, setVersion] = useState(0);

  const applyTemplate = (form) => {
    sessionStorage.setItem('tnjobz_wizard_job_details', JSON.stringify(form));
    setVersion((v) => v + 1);
  };

  return (
    <RecruiterLayout activeTab="jobs">
      <main className="p-4 md:p-8 max-w-5xl w-full mx-auto space-y-6">
        <div className="border-b border-slate-150 pb-4">
          <h1 className="text-2xl md:text-3xl font-black text-indigo-950 tracking-tight">Post a New Job</h1>
          <p className="text-sm font-medium text-slate-450 mt-1">
            Create a new vacancy posting draft for your company.
          </p>
        </div>

        <JobTemplatePicker onUse={applyTemplate} />

        <JobWizardProvider key={version}>
          {/* Stepper Header (Step 1 active) */}
          <JobPostingStepper currentStep={1} />

          {/* Step 1 Form */}
          <JobDetailsForm />
        </JobWizardProvider>
      </main>
    </RecruiterLayout>
  );
}
