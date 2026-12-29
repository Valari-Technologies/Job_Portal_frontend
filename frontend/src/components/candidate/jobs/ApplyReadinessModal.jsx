import { X, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import useEscapeKey from '../../../utils/useEscapeKey';

// Asked once, just before a first application: the employer scores the resume and the
// skills, so say plainly what is missing and let the candidate choose.
export default function ApplyReadinessModal({ concerns, job, onClose, onApplyAnyway }) {
  useEscapeKey(true, onClose);
  const navigate = useNavigate();
  if (!concerns || concerns.length === 0) return null;

  const fixFirst = () => {
    onClose();
    navigate(concerns[0].section === 'resume' ? '/candidate/resume' : '/candidate/profile');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-sans select-none animate-fadeIn">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-readiness-title"
        className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-w-md w-full mx-4 space-y-5 z-10 animate-scaleUp"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto h-16 w-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shadow-xs">
          <AlertCircle className="h-8 w-8" />
        </div>

        <div className="space-y-2 text-center">
          <h3 id="apply-readiness-title" className="text-xl font-black text-slate-900 tracking-tight">Before you apply</h3>
          <p className="text-xs font-semibold text-slate-600 leading-relaxed px-2">
            Employers score your resume and skills against {job?.title ? `"${job.title}"` : 'the job'}. A quick fix now gives you a better chance.
          </p>
        </div>

        <div className="space-y-2">
          {concerns.map((concern) => (
            <div key={concern.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-0.5">
              <p className="text-xs font-black text-slate-900">{concern.title}</p>
              <p className="text-[11px] font-semibold text-slate-500 leading-relaxed">{concern.detail}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onApplyAnyway}
            className="flex-1 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-extrabold text-slate-700 transition-colors cursor-pointer min-h-[44px]"
          >
            Apply anyway
          </button>
          <button
            type="button"
            onClick={fixFirst}
            className="flex-1 py-3 px-5 rounded-xl bg-[#3B00FF] hover:bg-[#3000E0] text-white text-xs font-extrabold shadow-md shadow-[#3B00FF]/25 transition-all cursor-pointer min-h-[44px]"
          >
            Fix it first
          </button>
        </div>
      </div>
    </div>
  );
}
