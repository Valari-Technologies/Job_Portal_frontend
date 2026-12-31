import { useState } from 'react';
import RecruiterJobActions from './RecruiterJobActions';
import { Calendar, MapPin, Building2, X } from 'lucide-react';
import { isLocalOnlyJob } from '../../../services/recruiter/recruiterJobsService';
import { formatExperience, formatSalaryRange } from '../../../utils/jobDisplay';

export default function RecruiterJobCard({ job, onJobChanged }) {
  const [showModal, setShowModal] = useState(false);

  // The job's real status comes first. Only a live (Published) job past its deadline is "Expired".
  const getStatusStyle = (status, deadline) => {
    if (isLocalOnlyJob(job)) {
      return { badge: 'bg-slate-100 text-slate-700 border-slate-300', label: 'Not saved to server' };
    }
    const todayStr = new Date().toLocaleDateString('en-CA');
    const isDeadlinePassed = Boolean(deadline && String(deadline).split('T')[0] < todayStr);
    const key = String(status || '').trim().toUpperCase().replace(/\s+/g, '_');

    switch (key) {
      case 'PUBLISHED':
      case 'ACTIVE':
        return isDeadlinePassed
          ? { badge: 'bg-amber-50 text-amber-800 border-amber-200', label: 'Expired' }
          : { badge: 'bg-emerald-50 text-emerald-800 border-emerald-200', label: 'Published' };
      case 'EXPIRED':
        return { badge: 'bg-amber-50 text-amber-800 border-amber-200', label: 'Expired' };
      case 'PENDING_REVIEW':
        return { badge: 'bg-blue-50 text-blue-800 border-blue-200', label: 'Pending Review' };
      case 'REJECTED':
        return { badge: 'bg-rose-50 text-rose-800 border-rose-200', label: 'Rejected' };
      case 'CLOSED':
        return { badge: 'bg-slate-100 text-slate-700 border-slate-300', label: 'Closed' };
      case 'DRAFT':
      default:
        return { badge: 'bg-amber-50 text-amber-800 border-amber-200', label: job.status || 'Draft' };
    }
  };

  const statusInfo = getStatusStyle(job.status, job.deadline || job.application_deadline);

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-150 p-5 space-y-3.5 shadow-xs hover:border-indigo-200 transition-colors border-l-4 border-l-indigo-600">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${statusInfo.badge}`}>
              {statusInfo.label}
            </span>
            {job.category && (
              <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                {job.category}
              </span>
            )}
          </div>

          <RecruiterJobActions
            job={job}
            isExpired={statusInfo.label === 'Expired'}
            onJobChanged={onJobChanged}
            onViewDetails={() => setShowModal(true)}
          />
        </div>

        <h3 className="text-lg font-bold text-slate-900 tracking-tight">{job.title}</h3>

        {isLocalOnlyJob(job) && (
          <p className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            This job is saved only on this device, so applicants cannot see it. Open the menu to save it to the server or delete it.
          </p>
        )}

        {job.status === 'REJECTED' && job.rejection_reason && (
          <p className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            <span className="font-black">Rejected: </span>{job.rejection_reason}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            <span>{job.location || 'Not specified'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>Posted: {job.posted_date || job.createdAt || '-'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>Deadline: {job.deadline || '-'}</span>
          </div>
        </div>
      </div>

      {/* View Job Details Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col p-6 sm:p-8 shadow-2xl border border-slate-150 relative overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100 pr-8">
              <div className="space-y-1">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${statusInfo.badge}`}>
                  {statusInfo.label}
                </span>
                <h2 className="text-2xl font-black text-indigo-950 tracking-tight">{job.title}</h2>
                <p className="text-xs font-bold text-indigo-600 flex items-center gap-1.5 mt-0.5">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>{job.company_name || job.employer_name || 'Company'}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Modal Content */}
            <div className="flex-1 overflow-y-auto space-y-5 py-4 pr-1 text-xs">
              {/* Core Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <span className="text-slate-400 font-bold block">Category</span>
                  <span className="font-bold text-slate-800">{job.category || job.category_info?.name || 'Not specified'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <span className="text-slate-400 font-bold block">Work Mode</span>
                  <span className="font-bold text-slate-800">{job.workMode || job.work_mode_info?.name || 'Not specified'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <span className="text-slate-400 font-bold block">Experience</span>
                  <span className="font-bold text-slate-800">
                    {formatExperience(job.minExperience || job.experience_min, job.maxExperience || job.experience_max)}
                  </span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <span className="text-slate-400 font-bold block">Salary Range</span>
                  <span className="font-bold text-slate-800">
                    {formatSalaryRange(job.minSalary || job.salary_min, job.maxSalary || job.salary_max)}
                  </span>
                </div>
              </div>

              {/* Location & Deadline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-slate-400 font-bold block">Location</span>
                    <span className="font-bold text-slate-800">{job.location || 'Not specified'}</span>
                  </div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-slate-400 font-bold block">Application Deadline</span>
                    <span className="font-bold text-slate-800">{job.deadline || job.application_deadline || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Skills */}
              {Array.isArray(job.skills) && job.skills.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Required Skills</h4>
                  <div className="flex flex-wrap gap-2">
                    {job.skills.map((sk, idx) => {
                      const skillName = typeof sk === 'string' ? sk : (sk.name || sk.title || String(sk));
                      if (!skillName) return null;
                      return (
                        <span key={idx} className="px-3 py-1 bg-teal-50 text-teal-800 border border-teal-200 rounded-xl text-xs font-bold">
                          {skillName}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Description */}
              {job.description && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Job Description</h4>
                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-150 whitespace-pre-line">
                    {job.description}
                  </p>
                </div>
              )}

              {/* Key Responsibilities */}
              {(job.responsibilities || job.requirements) && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Key Responsibilities</h4>
                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-150 whitespace-pre-line">
                    {job.responsibilities || job.requirements}
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
