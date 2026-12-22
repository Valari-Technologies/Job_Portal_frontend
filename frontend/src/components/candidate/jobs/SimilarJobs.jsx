import { Link } from 'react-router-dom';
import { MapPin, Banknote } from 'lucide-react';
import MatchBadge from './MatchBadge';

function salaryText(job) {
  return job.salaryMin || job.salaryMax ? job.salary : 'Salary not disclosed';
}

// A short list of other jobs to open from a job page. Shows nothing when the list is empty.
export default function SimilarJobs({ title, subtitle, jobs }) {
  if (!jobs || jobs.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="space-y-0.5">
        <h3 className="text-base font-black text-slate-900">{title}</h3>
        {subtitle && <p className="text-[11px] font-semibold text-slate-400">{subtitle}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {jobs.map((job) => (
          <Link
            key={job.id}
            to={`/candidate/jobs/${job.id}`}
            className="rounded-2xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:shadow-md hover:border-[#3B00FF]/40 flex flex-col gap-2.5 font-sans"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-10 w-10 rounded-full bg-white border border-black flex items-center justify-center text-slate-900 font-black text-sm shrink-0 overflow-hidden">
                {job.companyLogo ? (
                  <img src={job.companyLogo} alt={job.company} className="h-full w-full object-cover rounded-full" />
                ) : (
                  <span>{job.companyInitials}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-slate-900 leading-snug truncate">{job.title}</p>
                <p className="text-xs font-bold text-[#3B00FF] truncate">{job.company}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-extrabold text-slate-600">
              <span className="inline-flex items-center gap-1 min-w-0">
                <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{job.location}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Banknote className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>{salaryText(job)}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <MatchBadge match={job.match} />
              {job.workMode && (
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-extrabold">{job.workMode}</span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
