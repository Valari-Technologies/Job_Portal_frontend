import { useState, useEffect } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { fetchOfferedSlots, offerSlots, cancelSlots } from '../../../services/engagementService';
import useEscapeKey from '../../../utils/useEscapeKey';
import ScheduleModeToggle from './ScheduleModeToggle';

const FIELD = 'w-full rounded-xl border border-slate-200 p-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF] bg-white';
const MAX_SLOTS = 5;
// Slots are judged in Indian time, so today's date is read in Indian time too.
const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

// The recruiter offers a few times; the candidate picks one.
export default function InterviewSlotsModal({ applicationId, candidateName, onClose, onSwitchToFixed }) {
  useEscapeKey(true, onClose);
  const [offered, setOffered] = useState([]);
  const [rows, setRows] = useState([{ date: '', time: '' }, { date: '', time: '' }]);
  const [type, setType] = useState('ONLINE');
  const [place, setPlace] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetchOfferedSlots(applicationId).then((res) => {
      if (active && res.success) setOffered(res.data.slots);
    });
    return () => { active = false; };
  }, [applicationId]);

  const update = (index, key, value) => setRows(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setDone('');
    const slots = rows.filter((row) => row.date || row.time);
    if (!slots.length || slots.some((row) => !row.date || !row.time)) {
      setError('Every time slot needs both a date and a time.');
      return;
    }
    setIsBusy(true);
    const res = await offerSlots(applicationId, {
      interview_type: type,
      meeting_link: type === 'ONLINE' ? place : '',
      location: type === 'IN_PERSON' ? place : '',
      phone_number: '',
      slots,
    });
    setIsBusy(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setOffered(res.data.slots);
    setDone('Times sent. The candidate has been informed and can pick one.');
  };

  const withdraw = async () => {
    setIsBusy(true);
    const res = await cancelSlots(applicationId);
    setIsBusy(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setOffered([]);
    setDone('The offered times were cancelled.');
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn" onClick={(e) => e.stopPropagation()}>
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-4 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-slate-150 pb-3">
          <div>
            <span className="text-[10px] font-black uppercase text-[#3B00FF] tracking-wider">Interview Setup</span>
            <h3 className="text-base font-black text-slate-900">Schedule Interview</h3>
            <p className="text-xs font-bold text-slate-500">{candidateName} will pick one of the times you offer.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {onSwitchToFixed && <ScheduleModeToggle mode="candidate" onChange={onSwitchToFixed} />}

        {offered.length > 0 && (
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3 space-y-2">
            <p className="text-xs font-black text-slate-900">Waiting for the candidate to choose:</p>
            <ul className="text-xs font-semibold text-slate-600 space-y-0.5">
              {offered.map((slot) => <li key={slot.id}>{slot.date} at {slot.time}</li>)}
            </ul>
            <button type="button" onClick={withdraw} disabled={isBusy} className="text-xs font-black text-rose-600 hover:underline cursor-pointer disabled:opacity-50">
              Cancel these times
            </button>
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Interview type</label>
            <select value={type} onChange={(e) => { setType(e.target.value); setPlace(''); }} className={FIELD}>
              <option value="ONLINE">Online</option>
              <option value="PHONE">Phone</option>
              <option value="IN_PERSON">In person</option>
            </select>
          </div>
          {type !== 'PHONE' && (
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">{type === 'ONLINE' ? 'Meeting link' : 'Address'}{type === 'ONLINE' && <span className="font-semibold text-slate-400"> (optional, you can add it after the candidate picks a time)</span>}</label>
              <input
                type={type === 'ONLINE' ? 'url' : 'text'}
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder={type === 'ONLINE' ? 'https://...' : 'Office address'}
                className={FIELD}
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 block">Time slots (up to {MAX_SLOTS})</label>
            {rows.map((row, index) => (
              <div key={index} className="flex items-center gap-2">
                <input type="date" aria-label={`Date ${index + 1}`} min={todayInIndia()} value={row.date} onChange={(e) => update(index, 'date', e.target.value)} className={FIELD} />
                <input type="time" aria-label={`Time ${index + 1}`} value={row.time} onChange={(e) => update(index, 'time', e.target.value)} className={FIELD} />
                <button
                  type="button"
                  aria-label={`Remove slot ${index + 1}`}
                  disabled={rows.length === 1}
                  onClick={() => setRows(rows.filter((_, i) => i !== index))}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {rows.length < MAX_SLOTS && (
              <button type="button" onClick={() => setRows([...rows, { date: '', time: '' }])} className="inline-flex items-center gap-1 text-xs font-black text-[#3B00FF] hover:underline cursor-pointer">
                <Plus className="h-3.5 w-3.5" /> Add another time
              </button>
            )}
          </div>

          {error && <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{error}</p>}
          {done && <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">{done}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">Close</button>
            <button type="submit" disabled={isBusy} className="px-5 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer disabled:opacity-50">
              {isBusy ? 'Sending...' : offered.length ? 'Replace Times' : 'Send Times'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
