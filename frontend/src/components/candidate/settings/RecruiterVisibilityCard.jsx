import { useState, useEffect } from 'react';
import { Eye } from 'lucide-react';
import { fetchVisibility, saveVisibility } from '../../../services/engagementService';

const OPTIONS = [
  { value: true, title: 'Visible to Recruiters', text: 'Verified employers can find your profile in search. Your email, phone and resume are shown to them only after they send you a message.' },
  { value: false, title: 'Private', text: 'Only you and the companies you apply to can see your profile.' },
];

export default function RecruiterVisibilityCard() {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetchVisibility().then((res) => {
      if (!active) return;
      if (res.success) setState(res.data);
      else setError(res.message);
    });
    return () => { active = false; };
  }, []);

  const choose = async (visible) => {
    if (isSaving || state?.visible === visible) return;
    setIsSaving(true);
    setError('');
    const res = await saveVisibility(visible);
    setIsSaving(false);
    if (res.success) setState((prev) => ({ ...prev, visible: res.data.visible }));
    else setError(res.message);
  };

  return (
    <div className="lg:col-span-6 bg-white border border-slate-200 p-6 sm:p-7 rounded-3xl space-y-4 shadow-2xs">
      <div className="flex items-center gap-2">
        <Eye className="h-5 w-5 text-[#3B00FF]" />
        <h3 className="text-base sm:text-lg font-black text-slate-900">Profile Visibility</h3>
      </div>

      <div className="space-y-3">
        {OPTIONS.map((option) => (
          <label
            key={option.title}
            className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
              state?.visible === option.value
                ? 'border-[#3B00FF] bg-indigo-50/40 ring-1 ring-[#3B00FF]'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <input
              type="radio"
              name="recruiter-visibility"
              checked={state?.visible === option.value}
              disabled={!state || isSaving}
              onChange={() => choose(option.value)}
              className="mt-0.5 text-[#3B00FF] focus:ring-[#3B00FF]"
            />
            <div>
              <h4 className="text-xs font-black text-slate-900">{option.title}</h4>
              <p className="text-[11px] font-semibold text-slate-500">{option.text}</p>
            </div>
          </label>
        ))}
      </div>

      {state?.contacted_by?.length > 0 && (
        <p className="text-[11px] font-bold text-slate-500">
          Companies that contacted you: {state.contacted_by.join(', ')}
        </p>
      )}
      {error && <p className="text-[11px] font-bold text-rose-700">{error}</p>}
    </div>
  );
}
