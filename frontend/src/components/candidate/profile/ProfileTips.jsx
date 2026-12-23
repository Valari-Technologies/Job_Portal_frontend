import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, CheckCircle2, ListChecks } from 'lucide-react';
import { fetchProfileTips } from '../../../services/engagementService';

// What to add or fix on the profile and why it helps, read from the real profile.
// Shows words only: no score and no percentage.
export default function ProfileTips({ refreshKey, onOpenSection }) {
  const [tips, setTips] = useState(null);

  useEffect(() => {
    let isMounted = true;
    fetchProfileTips().then((res) => {
      if (isMounted && res.success) setTips(res.data.tips);
    });
    return () => { isMounted = false; };
  }, [refreshKey]);

  if (!tips || tips.length === 0) return null;

  const todo = tips.filter((tip) => !tip.done);
  const done = tips.filter((tip) => tip.done);

  return (
    <div className="bg-white border border-slate-200 p-6 rounded-3xl shadow-2xs space-y-4 font-sans">
      <div className="flex items-center gap-2">
        <ListChecks className="h-4.5 w-4.5 text-[#3B00FF]" />
        <span className="text-xs font-black text-slate-900 uppercase tracking-wider">How to improve your profile</span>
      </div>

      {todo.length === 0 ? (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-slate-500">Nothing to fix. Your profile has everything employers look for.</p>
          <Link
            to="/candidate/jobs?sort=match"
            className="w-full py-3 rounded-xl bg-[#3B00FF] hover:bg-[#3000D6] text-white text-xs font-extrabold flex items-center justify-center transition-colors min-h-[44px]"
          >
            See jobs that match your resume
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {todo.map((tip) => (
            <button
              key={tip.id}
              type="button"
              onClick={() => onOpenSection(tip.section)}
              className="w-full text-left flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#3B00FF]/40 transition-colors group cursor-pointer"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-xs font-black text-slate-900 group-hover:text-[#3B00FF] transition-colors">{tip.title}</p>
                <p className="text-[11px] font-semibold text-slate-500 leading-relaxed">{tip.detail}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-[#3B00FF] shrink-0 mt-0.5" />
            </button>
          ))}
        </div>
      )}

      {done.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-slate-150">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Already in place</span>
          <ul className="space-y-1.5">
            {done.map((tip) => (
              <li key={tip.id} className="flex items-start gap-2 text-xs font-bold text-slate-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{tip.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
