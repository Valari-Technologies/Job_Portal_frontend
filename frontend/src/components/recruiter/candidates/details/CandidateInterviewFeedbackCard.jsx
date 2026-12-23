import { useState, useEffect } from 'react';
import { MessageSquare, ThumbsUp, ThumbsDown, Star, Trash2, Plus } from 'lucide-react';
import { fetchFeedback, addFeedback, deleteFeedback } from '../../../../services/engagementService';
import { showConfirm } from '../../../../utils/dialog';

const FIELD = 'w-full rounded-xl border border-slate-200 p-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF] bg-white';
const AREAS = [['technical', 'Technical skill'], ['communication', 'Communication'], ['attitude', 'Attitude']];
const RECOMMENDATIONS = {
  RECOMMENDED: { label: 'Recommended', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  MAYBE: { label: 'Maybe', style: 'bg-amber-50 text-amber-800 border-amber-200' },
  NOT_RECOMMENDED: { label: 'Not recommended', style: 'bg-red-50 text-red-700 border-red-100' },
};
const EMPTY = { interviewer_name: '', technical: '', communication: '', attitude: '', recommendation: '', notes: '' };

// Interview scorecards for one application. The candidate never sees these.
export default function CandidateInterviewFeedbackCard({ applicationId, onChanged }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [isAdding, setIsAdding] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchFeedback(applicationId).then((res) => {
      if (!active) return;
      if (res.success) setData(res.data);
      else setError(res.message);
    });
    return () => { active = false; };
  }, [applicationId]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const apply = (next) => {
    setData(next);
    onChanged?.(next.summary);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    if (AREAS.some(([key]) => !form[key]) || !form.recommendation) {
      setError('Rate every area and choose a recommendation.');
      return;
    }
    setError('');
    setIsBusy(true);
    const res = await addFeedback(applicationId, form);
    setIsBusy(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    apply(res.data);
    setForm(EMPTY);
    setIsAdding(false);
  };

  const remove = async (entry) => {
    if (!await showConfirm(`Delete the feedback from ${entry.interviewer_name}?`, { title: 'Delete feedback?', confirmLabel: 'Delete', danger: true })) return;
    setError('');
    const res = await deleteFeedback(entry.id);
    if (!res.success) {
      setError(res.message);
      return;
    }
    apply(res.data);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-150 p-6 space-y-4 shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-indigo-600" />
          <h3 className="text-base font-black text-slate-900">Interview Feedback</h3>
        </div>
        {data?.summary && (
          <span className="inline-flex items-center gap-1 text-xs font-black text-slate-800">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {data.summary.average} / 5 · {data.summary.count} {data.summary.count === 1 ? 'entry' : 'entries'}
          </span>
        )}
      </div>

      {!data && !error && <p className="text-xs font-medium text-slate-450 italic py-2">Loading...</p>}

      {data && data.feedback.length === 0 && (
        <p className="text-xs font-medium text-slate-450 italic py-2">
          {data.can_add ? 'No interview feedback yet.' : 'You can add feedback once an interview is scheduled.'}
        </p>
      )}

      {data?.feedback.length > 0 && (
        <div className="space-y-3">
          {data.feedback.map((item) => (
            <div key={item.id} className="bg-indigo-50/60 rounded-xl p-4 border border-indigo-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-7 w-7 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {item.interviewer_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-900 truncate">{item.interviewer_name}</p>
                    <p className="text-[10px] font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border ${RECOMMENDATIONS[item.recommendation].style}`}>
                    {item.recommendation === 'RECOMMENDED' && <ThumbsUp className="h-3 w-3" />}
                    {item.recommendation === 'NOT_RECOMMENDED' && <ThumbsDown className="h-3 w-3" />}
                    {RECOMMENDATIONS[item.recommendation].label}
                  </span>
                  <button type="button" onClick={() => remove(item)} aria-label={`Delete feedback from ${item.interviewer_name}`} className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-[11px] font-bold text-slate-600">
                {AREAS.map(([key, label]) => `${label} ${item[key]}/5`).join(' · ')}
              </p>
              {item.notes && <p className="text-xs font-medium text-slate-700 leading-relaxed whitespace-pre-wrap">{item.notes}</p>}
            </div>
          ))}
        </div>
      )}

      {data?.can_add && !isAdding && (
        <button type="button" onClick={() => setIsAdding(true)} className="inline-flex items-center gap-1 text-xs font-black text-[#3B00FF] hover:underline cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> Add feedback
        </button>
      )}

      {isAdding && (
        <form onSubmit={submit} className="space-y-3 border-t border-slate-100 pt-3">
          <label className="block text-xs font-bold text-slate-700">
            Interviewer name (optional)
            <input className={`${FIELD} mt-1`} maxLength={80} value={form.interviewer_name} onChange={(e) => set('interviewer_name', e.target.value)} placeholder="Your name is used if left empty" />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {AREAS.map(([key, label]) => (
              <label key={key} className="block text-xs font-bold text-slate-700">
                {label}
                <select className={`${FIELD} mt-1`} value={form[key]} onChange={(e) => set(key, e.target.value)}>
                  <option value="">Rate</option>
                  <option value="1">1 - Poor</option>
                  <option value="2">2 - Fair</option>
                  <option value="3">3 - Good</option>
                  <option value="4">4 - Very good</option>
                  <option value="5">5 - Excellent</option>
                </select>
              </label>
            ))}
          </div>
          <label className="block text-xs font-bold text-slate-700">
            Recommendation
            <select className={`${FIELD} mt-1`} value={form.recommendation} onChange={(e) => set('recommendation', e.target.value)}>
              <option value="">Choose</option>
              {Object.entries(RECOMMENDATIONS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Notes (optional)
            <textarea rows={3} maxLength={2000} className={`${FIELD} mt-1`} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="What went well, what was missing..." />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setIsAdding(false); setError(''); }} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">Cancel</button>
            <button type="submit" disabled={isBusy} className="px-5 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer disabled:opacity-50">
              {isBusy ? 'Saving...' : 'Save Feedback'}
            </button>
          </div>
        </form>
      )}

      {error && <p role="alert" className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{error}</p>}
    </div>
  );
}
