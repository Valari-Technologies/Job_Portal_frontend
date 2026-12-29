import { useEffect, useRef, useState } from 'react';
import { MoreVertical, MapPin, Phone, Mail, FileText, Briefcase } from 'lucide-react';
import ApplicationStatusBadge from './ApplicationStatusBadge';
import { movesFrom } from './kanbanRules';
import { onActivateKey } from '../../../utils/a11y';

export default function ApplicationCard({ application, onViewDetails, onUpdateStatus, isSelected = false, onToggleSelect, unreadCount = 0 }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => {
      if (e.key === 'Escape' || (e.type === 'mousedown' && !menuRef.current?.contains(e.target))) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menuOpen]);

  const candidate = application?.candidate || {};
  const job = application?.job || {};

  // Only the moves the server accepts are offered.
  const moves = movesFrom(String(application?.status || '').toUpperCase());
  const canMove = (target) => moves.includes(target);

  const skillsList = Array.isArray(candidate.skills) ? candidate.skills.slice(0, 3) : [];

  return (
    <div role="button" tabIndex={0} onKeyDown={onActivateKey} 
      onClick={() => onViewDetails(application)}
      className={`bg-white rounded-3xl border p-5 space-y-4 shadow-2xs hover:border-[#3B00FF]/40 hover:shadow-md transition-all relative flex flex-col justify-between cursor-pointer group ${isSelected ? 'border-[#3B00FF]/60' : 'border-slate-200'}`}
    >
      
      {/* Top Row: Candidate Header & Three-dot menu */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          {onToggleSelect && (
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggleSelect(application.id)}
              onClick={(e) => e.stopPropagation()}
              aria-label={`Select ${candidate.full_name || 'candidate'}`}
              className="h-4 w-4 shrink-0 accent-[#3B00FF] cursor-pointer"
            />
          )}
          {candidate.profile_photo ? (
            <img 
              src={candidate.profile_photo} 
              alt={candidate.full_name} 
              className="h-12 w-12 rounded-full object-cover border-2 border-white shadow-xs shrink-0" 
            />
          ) : (
            <div className="h-12 w-12 rounded-full bg-indigo-50 text-[#3B00FF] border border-indigo-100 flex items-center justify-center font-black text-sm shrink-0">
              {candidate.initials || candidate.full_name?.charAt(0) || 'C'}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-base font-black text-slate-900 leading-tight truncate group-hover:text-[#3B00FF] transition-colors">
              {candidate.full_name || 'Candidate Name'}
            </h3>
            {candidate.headline && (
              <p className="text-xs font-bold text-[#3B00FF] truncate mt-0.5">
                {candidate.headline}
              </p>
            )}
            <span className="text-[10px] font-semibold text-slate-400 mt-0.5 block">
              Applied {application.applied_time || 'recently'}
            </span>
          </div>
        </div>

        {/* Options Menu */}
        <div ref={menuRef} className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            aria-label="More application options"
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
          >
            <MoreVertical className="h-4.5 w-4.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-8 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-30 text-xs font-bold text-slate-700">
              <button
                type="button"
                onClick={() => { setMenuOpen(false); onViewDetails(application); }}
                className="w-full text-left px-3.5 py-2 hover:bg-indigo-50 hover:text-[#3B00FF] cursor-pointer"
              >
                View Full Profile & Resume
              </button>
              {canMove('UNDER_REVIEW') && (
<button
                type="button"
                onClick={() => { setMenuOpen(false); onUpdateStatus(application.id, 'UNDER_REVIEW'); }}
                className="w-full text-left px-3.5 py-2 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
              >
                Mark as Under Review
              </button>
)}
              {canMove('SHORTLISTED') && (
<button
                type="button"
                onClick={() => { setMenuOpen(false); onUpdateStatus(application.id, 'SHORTLISTED'); }}
                className="w-full text-left px-3.5 py-2 hover:bg-indigo-50 hover:text-[#3B00FF] cursor-pointer"
              >
                Shortlist Candidate
              </button>
)}
              {canMove('INTERVIEW') && (
<button
                type="button"
                onClick={() => { setMenuOpen(false); onViewDetails(application); }}
                className="w-full text-left px-3.5 py-2 hover:bg-purple-50 hover:text-[#3B00FF] cursor-pointer"
              >
                Schedule Interview
              </button>
)}
              {canMove('SELECTED') && (
<button
                type="button"
                onClick={() => { setMenuOpen(false); onUpdateStatus(application.id, 'SELECTED'); }}
                className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
              >
                Mark as Selected
              </button>
)}
              {canMove('REJECTED') && (
<button
                type="button"
                onClick={() => { setMenuOpen(false); onUpdateStatus(application.id, 'REJECTED'); }}
                className="w-full text-left px-3.5 py-2 hover:bg-red-50 hover:text-red-600 text-red-600 cursor-pointer border-t border-slate-100"
              >
                Reject Application
              </button>
)}
            </div>
          )}
        </div>
      </div>

      {unreadCount > 0 && (
        <span className="self-start inline-flex px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
          {unreadCount} new message{unreadCount === 1 ? '' : 's'}
        </span>
      )}
      <div className="h-px bg-slate-100 w-full" />

      {/* Applied Role Info */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">APPLIED ROLE</span>
          <span className="text-[10px] font-bold text-slate-500">{job.company_name || 'Company'}</span>
        </div>
        <p className="text-sm font-black text-slate-900 leading-snug">{job.title || 'Job'}</p>
      </div>

      {/* Candidate Contact & Details Row */}
      <div className="space-y-1.5 text-xs font-semibold text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          {candidate.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3 text-slate-400" />
              {candidate.location}
            </span>
          )}
          {candidate.phone && (
            <span className="flex items-center gap-1 font-mono text-[11px] text-slate-700">
              <Phone className="h-3 w-3 text-emerald-600" />
              {candidate.phone}
            </span>
          )}
          {candidate.email && (
            <span className="flex items-center gap-1 text-[11px] text-slate-500">
              <Mail className="h-3 w-3 text-slate-400" />
              {candidate.email}
            </span>
          )}
        </div>
      </div>

      {/* Candidate Resume Pill */}
      {application.resume_filename && (
        <div className="pt-0.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50/70 text-red-700 border border-red-100 text-xs font-bold">
            <FileText className="h-3.5 w-3.5 text-red-600" />
            <span className="truncate max-w-[200px]">{application.resume_filename}</span>
            <span className="text-[10px] text-red-500 uppercase font-black">PDF</span>
          </div>
        </div>
      )}

      {/* Skills Pills */}
      {skillsList.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {skillsList.map((sk, idx) => (
            <span key={idx} className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold border border-slate-200/60">
              {sk}
            </span>
          ))}
          {candidate.skills && candidate.skills.length > 3 && (
            <span className="px-1.5 py-0.5 text-[10px] font-bold text-slate-400">
              +{candidate.skills.length - 3} more
            </span>
          )}
        </div>
      )}

      {/* Footer: Status Badge & View Action */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <div className="flex flex-wrap items-center gap-1.5">
          <ApplicationStatusBadge status={application.status} />
          {application.match_score !== null && application.match_score !== undefined && (
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#3B00FF] border border-indigo-100 text-[10px] font-black">
              {application.match_score}% resume match
            </span>
          )}
          {['UNREADABLE', 'NO_RESUME'].includes(application.match_details?.status) && (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-black">
              {application.match_details.status === 'NO_RESUME' ? 'No resume' : 'Resume not readable'}
            </span>
          )}
          {application.feedback_summary && (
            <span
              title="Average interview rating"
              className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-black"
            >
              ★ {application.feedback_summary.average}/5
            </span>
          )}
          {application.screening_summary && (
            <span
              title="Screening answers that match what you wanted"
              className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-black"
            >
              {application.screening_summary.matched}/{application.screening_summary.total} answers
            </span>
          )}
        </div>
        
        <span className="text-xs font-black text-[#3B00FF] group-hover:underline flex items-center gap-1">
          View Profile &rarr;
        </span>
      </div>

    </div>
  );
}
