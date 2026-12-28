import { Link } from 'react-router-dom';
import { Zap, CheckCircle2, AlertCircle, FileText } from 'lucide-react';
import CustomDropdown from '../../shared/CustomDropdown';

// "Your resume fits this job": the same score the recruiter sees, with the skills
// the resume names and the ones it does not. Hidden for visitors and for jobs with
// no skills listed, as there is nothing fair to compare.
export default function JobResumeMatch({ match, resumes = [], onSelectResume }) {
  if (!match || match.status === 'NO_JOB_SKILLS') return null;

  const shell = 'rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-4';
  const heading = (
    <div className="flex items-center gap-2.5">
      <div className="p-2 rounded-xl bg-indigo-50 text-[#3B00FF]">
        <Zap className="h-5 w-5" />
      </div>
      <div>
        <h3 className="text-base font-black text-slate-900">Your resume vs this job</h3>
        <p className="text-[11px] font-semibold text-slate-400">
          {match.resumeName ? `Based on: ${match.resumeName}` : 'Based on your default resume'}
        </p>
      </div>
    </div>
  );

  // With more than one saved resume, the candidate chooses which one is compared.
  const picker = resumes.length > 1 && onSelectResume ? (
    <div className="space-y-1.5">
      <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Compare with resume</span>
      <CustomDropdown
        value={match.resumeId || ''}
        size="sm"
        onChange={(e) => onSelectResume(e.target.value)}
        options={resumes.map((r) => ({ value: String(r.id), label: `${r.fileName}${r.isPrimary ? ' (default)' : ''}` }))}
      />
    </div>
  ) : null;

  if (match.status === 'NO_RESUME' || match.status === 'UNREADABLE') {
    const noResume = match.status === 'NO_RESUME';
    return (
      <div className={shell}>
        {heading}
        {picker}
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600">
          <FileText className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <p>
              {noResume
                ? 'Upload your resume to see how well you fit this job, and which skills to add.'
                : 'We could not read any text in your resume. It may be a scanned picture. Upload a PDF or Word file with real text to see your match.'}
            </p>
            <Link to="/candidate/resume" className="inline-block text-[#3B00FF] font-black hover:underline">
              {noResume ? 'Upload resume' : 'Go to My Resume'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tone = match.score >= 75 ? 'text-emerald-600' : match.score >= 50 ? 'text-amber-600' : 'text-slate-600';
  const bar = match.score >= 75 ? 'bg-emerald-500' : match.score >= 50 ? 'bg-amber-500' : 'bg-slate-400';
  const verdict = match.score >= 75 ? 'Strong fit' : match.score >= 50 ? 'Good fit' : 'Partial fit';

  return (
    <div className={shell}>
      {heading}
      {picker}
      <div className="flex items-end gap-3">
        <span className={`text-4xl font-black leading-none ${tone}`}>{match.score}%</span>
        <span className="text-xs font-black text-slate-500 pb-1">{verdict}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${match.score}%` }} />
      </div>

      {match.matched.length > 0 && (
        <div className="space-y-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Your resume mentions
          </span>
          <div className="flex flex-wrap gap-2">
            {match.matched.map((skill) => (
              <span key={skill} className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black">{skill}</span>
            ))}
          </div>
        </div>
      )}

      {match.missing.length > 0 && (
        <div className="space-y-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">
            <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
            Not found in your resume
          </span>
          <div className="flex flex-wrap gap-2">
            {match.missing.map((skill) => (
              <span key={skill} className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-black">{skill}</span>
            ))}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 pt-1">
            If you have these skills, add them to your resume so recruiters can see them.{' '}
            <Link to="/candidate/resume" className="text-[#3B00FF] font-black hover:underline">Update resume</Link>
          </p>
        </div>
      )}
    </div>
  );
}
