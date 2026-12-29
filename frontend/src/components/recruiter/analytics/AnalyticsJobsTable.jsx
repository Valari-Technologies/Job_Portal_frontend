import { onActivateKey } from '../../../utils/a11y';
const STATUS_STYLES = {
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  REJECTED: 'bg-red-50 text-red-600 border-red-200',
};

const statusLabel = (status) =>
  String(status || '').toLowerCase().split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export default function AnalyticsJobsTable({ jobs, selectedJobId, onSelectJob }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-150 p-5 sm:p-6 space-y-4 shadow-xs">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="text-base font-black text-slate-900">Job by Job</h3>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">Click a job to see only its funnel and trend.</p>
      </div>

      {jobs.length === 0 ? (
        <p className="text-xs font-bold text-slate-400 text-center py-8">Post a job to start seeing analytics.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead>
              <tr className="text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100">
                <th className="py-2 pr-3">Job</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Views</th>
                <th className="py-2 px-3 text-right">Applications</th>
                <th className="py-2 px-3 text-right">Apply rate</th>
                <th className="py-2 px-3 text-right">Shortlisted</th>
                <th className="py-2 pl-3 text-right">Selected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((job) => {
                const isSelected = String(selectedJobId) === String(job.id);
                return (
                  <tr tabIndex={0} onKeyDown={onActivateKey}
                    key={job.id}
                    onClick={() => onSelectJob(isSelected ? 'ALL' : String(job.id))}
                    className={`cursor-pointer transition-colors ${isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50/80'}`}
                  >
                    <td className="py-3 pr-3 font-black text-slate-900 max-w-[220px] truncate">{job.title}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_STYLES[job.status] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                        {statusLabel(job.status)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-slate-700">{job.views}</td>
                    <td className="py-3 px-3 text-right font-bold text-slate-700">{job.applications}</td>
                    <td className="py-3 px-3 text-right font-bold text-slate-700">
                      {job.view_to_apply_rate === null ? '—' : `${job.view_to_apply_rate}%`}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-slate-700">{job.shortlisted}</td>
                    <td className="py-3 pl-3 text-right font-black text-emerald-700">{job.selected}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
