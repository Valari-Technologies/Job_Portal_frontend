import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { fetchOffers, sendOffer, withdrawOffer } from '../../../services/engagementService';
import { showConfirm } from '../../../utils/dialog';
import useEscapeKey from '../../../utils/useEscapeKey';

const FIELD = 'w-full rounded-xl border border-slate-200 p-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF] bg-white';
const STATUS_STYLE = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  ACCEPTED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DECLINED: 'bg-rose-50 text-rose-800 border-rose-200',
  WITHDRAWN: 'bg-slate-100 text-slate-700 border-slate-200',
  EXPIRED: 'bg-slate-100 text-slate-700 border-slate-200',
};
const STATUS_LABEL = { PENDING: 'Waiting for answer', ACCEPTED: 'Accepted', DECLINED: 'Declined', WITHDRAWN: 'Withdrawn', EXPIRED: 'Expired' };
const EMPTY = { designation: '', salary: '', salary_period: 'PER_MONTH', joining_date: '', expires_on: '', note: '' };

const formatDay = (value) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const inr = (value) => `₹${Number(value).toLocaleString('en-IN')}`;

// The recruiter sends a job offer; the candidate accepts or declines it.
export default function OfferModal({ applicationId, candidateName, onClose, onChanged }) {
  useEscapeKey(true, onClose);
  const [info, setInfo] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const today = new Date().toLocaleDateString('en-CA');

  useEffect(() => {
    let active = true;
    fetchOffers(applicationId).then((res) => {
      if (!active) return;
      if (res.success) setInfo(res.data);
      else setLoadError(res.message);
    });
    return () => { active = false; };
  }, [applicationId]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const reload = async () => {
    const res = await fetchOffers(applicationId);
    if (res.success) setInfo(res.data);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setError('');
    setIsBusy(true);
    const res = await sendOffer(applicationId, form);
    setIsBusy(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setForm(EMPTY);
    await reload();
    onChanged?.({ offer: res.data.offer, status: res.data.status });
  };

  const withdraw = async () => {
    if (!await showConfirm('Withdraw this offer? The candidate will be told it is no longer valid.', { title: 'Withdraw offer?', confirmLabel: 'Withdraw', danger: true })) return;
    setIsBusy(true);
    setError('');
    const res = await withdrawOffer(applicationId);
    setIsBusy(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    await reload();
    onChanged?.({ offer: res.data.offer });
  };

  const job = info?.job;
  const budget = job && (job.salary_min || job.salary_max)
    ? `${[job.salary_min, job.salary_max].filter(Boolean).map(inr).join(' - ')} ${job.salary_period === 'PER_YEAR' ? 'per year' : 'per month'}`
    : '';

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn" onClick={(e) => e.stopPropagation()}>
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-4 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-slate-150 pb-3">
          <div>
            <h3 className="text-base font-black text-slate-900">Job Offer</h3>
            <p className="text-xs font-bold text-slate-500">{candidateName} can accept or decline it.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!info && !loadError && <p className="text-xs font-semibold text-slate-500">Loading...</p>}
        {loadError && <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{loadError}</p>}

        {info?.openings && (
          <p className="text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            Openings: {info.openings.total} · Accepted {info.openings.accepted} · Waiting {info.openings.waiting} · {info.openings.left} left to offer
          </p>
        )}

        {info && info.offers.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-black text-slate-900">Offers sent</p>
            {info.offers.map((offer) => (
              <div key={offer.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-1 text-xs font-semibold text-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-slate-900">{offer.designation}</span>
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wide ${STATUS_STYLE[offer.status]}`}>{STATUS_LABEL[offer.status]}</span>
                </div>
                <p>{offer.salary_text} · Joining {formatDay(offer.joining_date)}</p>
                {offer.expires_on && <p>Reply before {formatDay(offer.expires_on)}</p>}
                {offer.note && <p className="text-slate-500">&ldquo;{offer.note}&rdquo;</p>}
                {offer.status === 'DECLINED' && offer.decline_reason && <p className="text-rose-700">Reason: {offer.decline_reason}</p>}
                {offer.status === 'PENDING' && (
                  <button type="button" onClick={withdraw} disabled={isBusy} className="text-xs font-black text-rose-600 hover:underline cursor-pointer disabled:opacity-50">
                    Withdraw this offer
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {info && !info.can_offer && <p className="text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">{info.reason}</p>}

        {info?.can_offer && (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-xs font-bold text-slate-500">Sending the offer marks {candidateName} as Selected and emails the details.</p>
            <label className="block text-xs font-bold text-slate-700">
              Designation
              <input className={`${FIELD} mt-1`} value={form.designation} maxLength={150} onChange={(e) => set('designation', e.target.value)} placeholder={job.title} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-bold text-slate-700">
                Offered salary (₹)
                <input className={`${FIELD} mt-1`} type="number" min="1" required value={form.salary} onChange={(e) => set('salary', e.target.value)} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Paid
                <select className={`${FIELD} mt-1`} value={form.salary_period} onChange={(e) => set('salary_period', e.target.value)}>
                  <option value="PER_MONTH">Per month</option>
                  <option value="PER_YEAR">Per year</option>
                </select>
              </label>
            </div>
            {budget && <p className="text-[11px] font-bold text-slate-400 -mt-1">Salary range on the job: {budget}</p>}
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-bold text-slate-700">
                Joining date
                <input className={`${FIELD} mt-1`} type="date" required min={today} value={form.joining_date} onChange={(e) => set('joining_date', e.target.value)} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Reply before (optional)
                <input className={`${FIELD} mt-1`} type="date" min={today} max={form.joining_date || undefined} value={form.expires_on} onChange={(e) => set('expires_on', e.target.value)} />
              </label>
            </div>
            <label className="block text-xs font-bold text-slate-700">
              Message (optional)
              <textarea rows={3} maxLength={1000} className={`${FIELD} mt-1`} value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="Documents to bring, reporting manager, next steps..." />
            </label>
            {error && <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{error}</p>}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">Cancel</button>
              <button type="submit" disabled={isBusy} className="px-5 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer disabled:opacity-50">
                {isBusy ? 'Sending...' : 'Send Offer'}
              </button>
            </div>
          </form>
        )}
        {info && !info.can_offer && error && <p className="text-xs font-bold text-rose-700">{error}</p>}
        {info && !info.can_offer && (
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">Close</button>
          </div>
        )}
      </div>
    </div>
  );
}
