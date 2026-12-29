import { useState, useEffect } from 'react';
import { Megaphone } from 'lucide-react';
import { fetchJobAlertPrefs, saveJobAlertPrefs } from '../../../services/engagementService';

const OPTIONS = [
  ['email', 'Email Alerts', 'Sent to your primary address'],
  ['in_app', 'In-App Alerts', 'Shown in your notifications'],
];

// Saved on the server, because the server is what sends the alerts.
export default function JobAlertsCard() {
  const [prefs, setPrefs] = useState(null);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetchJobAlertPrefs().then((res) => {
      if (!active) return;
      if (res.success) setPrefs(res.data);
      else setError(res.message);
    });
    return () => { active = false; };
  }, []);

  const toggle = async (key) => {
    setError('');
    setIsSaving(true);
    const res = await saveJobAlertPrefs({ [key]: !prefs[key] });
    setIsSaving(false);
    if (res.success) setPrefs(res.data);
    else setError(res.message);
  };

  return (
    <div className="lg:col-span-7 bg-white border border-slate-200 p-6 sm:p-7 rounded-3xl space-y-4 shadow-2xs">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-indigo-50 text-[#3B00FF] flex items-center justify-center shrink-0">
          <Megaphone className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-black text-slate-900">New Job Alerts</h3>
          <p className="text-xs font-semibold text-slate-500">Get an alert when a job is posted in your chosen interest, plus a daily email with other jobs that fit your skills and location.</p>
        </div>
      </div>

      <div className="space-y-3 pt-1">
        {OPTIONS.map(([key, label, hint]) => (
          <div key={key} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black text-slate-900">{label}</h4>
              <p className="text-[11px] font-semibold text-slate-500">{hint}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(prefs?.[key])}
              aria-label={label}
              disabled={!prefs || isSaving}
              onClick={() => toggle(key)}
              className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors disabled:opacity-60 ${prefs?.[key] ? 'bg-[#3B00FF]' : 'bg-slate-300'}`}
            >
              <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${prefs?.[key] ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
        ))}
      </div>
      {error && <p role="alert" className="text-xs font-bold text-rose-700">{error}</p>}
    </div>
  );
}
