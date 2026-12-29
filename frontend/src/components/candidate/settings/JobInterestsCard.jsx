import { Link } from 'react-router-dom';
import { Target } from 'lucide-react';
import { loadStoredOnboarding } from '../../../services/candidate/candidateOnboardingService';

// What the candidate picked at onboarding. Jobs in these areas are listed first on the Jobs page.
export default function JobInterestsCard() {
  const { industry, specializations } = loadStoredOnboarding();
  const hasChoices = Boolean(industry?.title);

  return (
    <div className="bg-white border border-slate-200 p-6 sm:p-7 rounded-3xl space-y-4 shadow-2xs">
      <div className="flex items-center gap-2">
        <Target className="h-5 w-5 text-[#3B00FF]" />
        <h3 className="text-base sm:text-lg font-black text-slate-900">Job Interests</h3>
      </div>

      <p className="text-[11px] font-semibold text-slate-500">
        Jobs in your industry and specializations are shown first. You still see every other job and can apply to any of them.
      </p>

      {hasChoices ? (
        <div className="space-y-2">
          <p className="text-xs font-black text-slate-900">{industry.title}</p>
          <div className="flex flex-wrap gap-2">
            {(specializations || []).map((spec) => (
              <span
                key={`${spec.source}-${spec.id ?? spec.title}`}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-black"
              >
                {spec.title}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs font-bold text-slate-500">You have not picked an industry yet.</p>
      )}

      <Link
        to="/candidate/onboarding/industry"
        className="inline-flex px-4 py-2 rounded-xl border border-[#3B00FF] text-[#3B00FF] hover:bg-indigo-50 font-extrabold text-xs transition-colors"
      >
        {hasChoices ? 'Change my interests' : 'Choose my interests'}
      </Link>
    </div>
  );
}
