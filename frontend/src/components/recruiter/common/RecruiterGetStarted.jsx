import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import { fetchRecruiterJobsFromApi } from '../../../services/recruiter/recruiterJobsService';
import { fetchEmployerProfileService, companyProfileMissing } from '../../../services/recruiter/recruiterCompanyService';

// A short checklist for an employer who has not posted a job yet. Gone for good after the first job.
export default function RecruiterGetStarted() {
  const [state, setState] = useState(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([fetchRecruiterJobsFromApi(), fetchEmployerProfileService()]).then(([jobsData, company]) => {
      if (!isMounted) return;
      setState({
        jobCount: (jobsData?.jobs || []).length,
        missing: company ? companyProfileMissing(company) : [],
      });
    });
    return () => { isMounted = false; };
  }, []);

  if (!state || state.jobCount > 0) return null;
  const profileDone = state.missing.length === 0;

  return (
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:p-6 space-y-4">
      <div className="space-y-0.5">
        <h2 className="text-base font-black text-slate-900">Get started in two steps</h2>
        <p className="text-xs font-semibold text-slate-600">Finish these and your first job reaches candidates today.</p>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-start gap-3">
          {profileDone ? <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" /> : <Circle className="h-5 w-5 text-slate-300 shrink-0" />}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-slate-900">Complete your company profile</p>
            <p className="text-xs font-semibold text-slate-500">
              {profileDone ? 'Candidates can see who you are.' : `Add your ${state.missing.join(' and ')} so candidates trust your jobs.`}
            </p>
          </div>
          {!profileDone && (
            <Link to="/recruiter/company-profile/edit" className="shrink-0 text-xs font-black text-[#3B00FF] hover:underline">Complete</Link>
          )}
        </div>

        <div className="flex items-start gap-3">
          <Circle className="h-5 w-5 text-slate-300 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-slate-900">Post your first job</p>
            <p className="text-xs font-semibold text-slate-500">Type the job title and use Generate with AI to write the description in seconds.</p>
          </div>
        </div>
      </div>

      <Link
        to="/recruiter/jobs/create"
        className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#3B00FF] hover:bg-[#3000D6] text-white text-xs font-extrabold transition-colors min-h-[44px]"
      >
        Post Your First Job
      </Link>
    </div>
  );
}
