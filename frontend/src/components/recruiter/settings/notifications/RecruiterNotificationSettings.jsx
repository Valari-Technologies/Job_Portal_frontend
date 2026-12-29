import { useState } from 'react';
import useUnsavedChangesGuard from '../../../../utils/useUnsavedChangesGuard';
import NotificationPreferenceRow from './NotificationPreferenceRow';

const DEFAULTS = {
  new_applications_email: true,
  new_applications_in_app: true,
  interview_reminders_email: true,
  interview_reminders_in_app: true
};

const fromServer = (snapshot) => ({
  new_applications_email: snapshot?.new_applications_email ?? DEFAULTS.new_applications_email,
  new_applications_in_app: snapshot?.new_applications_in_app ?? DEFAULTS.new_applications_in_app,
  interview_reminders_email: snapshot?.interview_reminders_email ?? DEFAULTS.interview_reminders_email,
  interview_reminders_in_app: snapshot?.interview_reminders_in_app ?? DEFAULTS.interview_reminders_in_app
});

export default function RecruiterNotificationSettings({ serverSnapshot, onSave }) {
  const [prevSnapshot, setPrevSnapshot] = useState(serverSnapshot);
  const [prefs, setPrefs] = useState(() => fromServer(serverSnapshot));
  const [saving, setSaving] = useState(false);

  if (serverSnapshot !== prevSnapshot) {
    setPrevSnapshot(serverSnapshot);
    setPrefs(fromServer(serverSnapshot));
  }

  const server = fromServer(serverSnapshot);
  const isDirty = Object.keys(DEFAULTS).some((key) => prefs[key] !== server[key]);
  useUnsavedChangesGuard(isDirty);

  const handleToggle = (key, val) => {
    setPrefs((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isDirty || saving) return;
    setSaving(true);
    await onSave(prefs);
    setSaving(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 flex-1">
      <div className="bg-white rounded-2xl border border-slate-150 p-6 md:p-8 space-y-6 shadow-xs">
        <div>
          <h2 className="text-base font-black text-slate-900">Application Alerts</h2>
          <p className="text-xs font-bold text-slate-450 mt-0.5">Get notified when candidates apply to your jobs.</p>
        </div>

        <div className="space-y-4 divide-y divide-slate-100">
          <NotificationPreferenceRow
            label="New Applications"
            description="Email notifications when a new candidate applies."
            checked={prefs.new_applications_email}
            onChange={(val) => handleToggle('new_applications_email', val)}
          />
          <NotificationPreferenceRow
            label="In-App Alerts"
            description="Show a notification in the dashboard when a new candidate applies."
            checked={prefs.new_applications_in_app}
            onChange={(val) => handleToggle('new_applications_in_app', val)}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-150 p-6 md:p-8 space-y-6 shadow-xs">
        <div>
          <h2 className="text-base font-black text-slate-900">Interview Reminders</h2>
          <p className="text-xs font-bold text-slate-450 mt-0.5">A reminder goes out 24 hours before each interview you have scheduled.</p>
        </div>

        <div className="space-y-4 divide-y divide-slate-100">
          <NotificationPreferenceRow
            label="Email Reminders"
            description="Email me before an interview starts."
            checked={prefs.interview_reminders_email}
            onChange={(val) => handleToggle('interview_reminders_email', val)}
          />
          <NotificationPreferenceRow
            label="In-App Reminders"
            description="Show a notification in the dashboard before an interview starts."
            checked={prefs.interview_reminders_in_app}
            onChange={(val) => handleToggle('interview_reminders_in_app', val)}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={() => setPrefs(fromServer(serverSnapshot))}
          disabled={!isDirty || saving}
          className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!isDirty || saving}
          className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold shadow-md shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
