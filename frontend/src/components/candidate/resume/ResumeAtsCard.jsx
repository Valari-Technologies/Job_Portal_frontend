import { Sparkles } from 'lucide-react';

// The resume's ATS score and what would raise it. It comes from the file itself, so it
// shows at once, without waiting for the AI suggestions.
export default function ResumeAtsCard({ ats, report }) {
  const tips = (report?.checks || [])
    .filter((check) => check.tip)
    .sort((a, b) => (b.max - b.points) - (a.max - a.points));
  const tone = ats.score == null ? 'bg-slate-100 text-slate-600'
    : ats.score >= 80 ? 'bg-emerald-100 text-emerald-800'
    : ats.score >= 60 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800';

  return (
    <div className="bg-indigo-50/50 border border-indigo-100 p-4 rounded-2xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-black text-slate-900 uppercase tracking-wider">
          <Sparkles className="h-3.5 w-3.5 text-[#3B00FF]" />
          ATS Score
        </span>
        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${tone}`}>{ats.label}</span>
      </div>

      <div>
        <p className="text-2xl font-black text-[#3B00FF]">
          {ats.score ?? '--'} <span className="text-xs font-bold text-slate-400">/100</span>
        </p>
        <div className="mt-1.5 h-1.5 rounded-full bg-indigo-200 overflow-hidden">
          <div className="h-full bg-[#3B00FF] rounded-full" style={{ width: `${ats.score ?? 0}%` }} />
        </div>
      </div>

      {report?.readable && report.job_match && (
        <div className="rounded-xl bg-white border border-indigo-100 p-2.5 space-y-1">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
            Resume quality {report.quality_score} · Job match {report.job_match.score}%
          </p>
          <p className="text-[11px] font-semibold text-slate-600 break-words">
            Fit for {report.job_match.title}
            {report.job_match.missing_skills?.length > 0 && (
              <> — add: <span className="font-black text-slate-800">{report.job_match.missing_skills.slice(0, 5).join(', ')}</span></>
            )}
          </p>
        </div>
      )}

      {report?.readable ? (
        <div className="space-y-1.5">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">How to improve</p>
          {tips.length === 0 ? (
            <p className="text-[11px] font-semibold text-slate-500">Your resume has every part we check for.</p>
          ) : (
            <ul className="space-y-1">
              {tips.map((check) => (
                <li key={check.label} className="flex items-start justify-between gap-2 text-[11px] font-semibold text-slate-600">
                  <span>{check.tip}</span>
                  <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-white border border-indigo-100 text-[10px] font-black text-[#3B00FF]">
                    +{check.max - check.points}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-[11px] font-semibold text-slate-500 leading-snug">{ats.feedback}</p>
      )}
    </div>
  );
}
