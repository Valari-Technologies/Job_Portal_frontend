import { useEffect, useState, useCallback } from 'react';
import { Clock } from 'lucide-react';
import { fetchOfferedSlots, remindSlots, cancelSlots } from '../../../services/engagementService';
import { showAlert, showConfirm } from '../../../utils/dialog';

const DAY = 24 * 60 * 60 * 1000;

function daysAgo(iso) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  if (days <= 0) return 'today';
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

function withinLastDay(iso) {
  return Boolean(iso) && Date.now() - new Date(iso).getTime() < DAY;
}

// Shows when interview times were offered and the candidate has not picked one yet.
export default function SlotsWaitingNotice({ applicationId, refreshKey = 0, onChanged }) {
  const [waiting, setWaiting] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetchOfferedSlots(applicationId);
    setWaiting(res.success && res.data.slots?.length ? res.data : null);
  }, [applicationId]);

  // The list is read again whenever the offer window closes (refreshKey changes).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load, refreshKey]);

  if (!waiting) return null;

  const remindedRecently = withinLastDay(waiting.reminded_at);

  const remind = async () => {
    setIsBusy(true);
    const res = await remindSlots(applicationId);
    setIsBusy(false);
    if (!res.success) { showAlert(res.message); return; }
    setWaiting(res.data);
  };

  const cancel = async () => {
    if (!await showConfirm('Cancel these offered times? The candidate will no longer be able to pick them.', {
      title: 'Cancel offered times', confirmLabel: 'Cancel times', danger: true,
    })) return;
    setIsBusy(true);
    const res = await cancelSlots(applicationId);
    setIsBusy(false);
    if (!res.success) { showAlert(res.message); return; }
    setWaiting(null);
    onChanged?.();
  };

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 sm:p-4 space-y-2">
      <div className="flex items-start gap-2">
        <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-black text-slate-900">
            Waiting for the candidate to pick a time ({waiting.slots.length} {waiting.slots.length === 1 ? 'time' : 'times'} sent {daysAgo(waiting.offered_at)})
          </p>
          <ul className="text-[11px] font-semibold text-slate-600 mt-1 space-y-0.5">
            {waiting.slots.map((slot) => <li key={slot.id}>{slot.date} at {slot.time}</li>)}
          </ul>
          <p className="text-[11px] font-bold text-slate-500 mt-1">
            {waiting.reminded_at
              ? `Reminder sent ${daysAgo(waiting.reminded_at)}.`
              : 'They get an automatic reminder if they have not picked within 3 days.'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-6">
        <button
          type="button"
          onClick={remind}
          disabled={isBusy || remindedRecently}
          title={remindedRecently ? 'A reminder was sent in the last 24 hours' : undefined}
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#3B00FF] hover:bg-indigo-50/50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Send reminder
        </button>
        <button
          type="button"
          onClick={cancel}
          disabled={isBusy}
          className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
        >
          Cancel times
        </button>
      </div>
    </div>
  );
}
