import { Briefcase } from 'lucide-react';
import { columnLabel, movesFrom } from './kanbanRules';
import { onActivateKey } from '../../../utils/a11y';

export default function ApplicationKanbanCard({ application, onViewDetails, onMove, isDragging, onDragStart, onDragEnd }) {
  const candidate = application?.candidate || {};
  const job = application?.job || {};
  const moves = movesFrom(application.status);
  const canDrag = moves.length > 0;

  return (
    <div role="button" tabIndex={0} onKeyDown={onActivateKey}
      draggable={canDrag}
      onDragStart={canDrag ? (e) => onDragStart(e, application) : undefined}
      onDragEnd={onDragEnd}
      onClick={() => onViewDetails(application)}
      className={`bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3 shadow-2xs hover:border-[#3B00FF]/40 hover:shadow-md transition-all group ${
        canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="flex items-center gap-2.5">
        {candidate.profile_photo ? (
          <img
            src={candidate.profile_photo}
            alt={candidate.full_name}
            draggable={false}
            className="h-9 w-9 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
          />
        ) : (
          <div className="h-9 w-9 rounded-full bg-indigo-50 text-[#3B00FF] border border-indigo-100 flex items-center justify-center font-black text-xs shrink-0">
            {candidate.initials || candidate.full_name?.charAt(0) || 'C'}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-sm font-black text-slate-900 leading-tight truncate group-hover:text-[#3B00FF] transition-colors">
            {candidate.full_name || 'Candidate Name'}
          </h3>
          <span className="text-[10px] font-semibold text-slate-400 block truncate">
            Applied {application.applied_time || 'recently'}
          </span>
        </div>
      </div>

      <div className="flex items-start gap-1.5 text-xs font-bold text-slate-700">
        <Briefcase className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
        <span className="leading-snug line-clamp-2">{job.title || 'Job'}</span>
      </div>

      {(application.match_score !== null && application.match_score !== undefined) || application.match_details || application.screening_summary || application.status === 'ACCEPTED' ? (
        <div className="flex flex-wrap items-center gap-1.5">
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
          {application.screening_summary && (
            <span
              title="Screening answers that match what you wanted"
              className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-black"
            >
              {application.screening_summary.matched}/{application.screening_summary.total} answers
            </span>
          )}
          {application.status === 'ACCEPTED' && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black">
              Offer accepted
            </span>
          )}
        </div>
      ) : null}

      {canDrag && (
        <div onClick={(e) => e.stopPropagation()}>
          <select
            aria-label={`Move ${candidate.full_name || 'applicant'} to another stage`}
            value=""
            onChange={(e) => { if (e.target.value) onMove(application, e.target.value); }}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:border-[#3B00FF]/40 focus:outline-none focus:border-[#3B00FF] cursor-pointer"
          >
            <option value="">Move to…</option>
            {moves.map(key => (
              <option key={key} value={key}>{columnLabel(key)}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
