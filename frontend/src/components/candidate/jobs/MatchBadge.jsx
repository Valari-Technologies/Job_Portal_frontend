import { Zap } from 'lucide-react';

// How well the candidate's resume fits a job, as the server worked it out.
// Nothing is shown when there is no number (no resume, or a job with no skills listed).
export default function MatchBadge({ match, size = 'md' }) {
  if (!match || typeof match.score !== 'number') return null;
  const tone = match.score >= 75
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : match.score >= 50
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';
  const sizing = size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]';
  return (
    <span
      title="How well your resume fits this job"
      className={`inline-flex items-center gap-1 rounded-lg border font-black ${sizing} ${tone}`}
    >
      <Zap className="h-3 w-3" />
      <span>{match.score}% match</span>
    </span>
  );
}
