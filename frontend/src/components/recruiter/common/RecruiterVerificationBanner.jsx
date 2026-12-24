import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Clock, AlertCircle } from 'lucide-react';
import { fetchEmployerProfileService, submitCompanyForVerification } from '../../../services/recruiter/recruiterCompanyService';

// Tells the employer where the company stands in verification. Nothing is shown once approved,
// because the "Verified Company" badge already says it.
export default function RecruiterVerificationBanner() {
  const [company, setCompany] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;
    fetchEmployerProfileService().then((data) => { if (isMounted) setCompany(data); });
    return () => { isMounted = false; };
  }, []);

  if (!company) return null;
  const status = String(company.verification_status || 'UNSUBMITTED').toUpperCase();
  if (status === 'APPROVED') return null;

  const send = async () => {
    setIsSending(true);
    setError('');
    const res = await submitCompanyForVerification();
    setIsSending(false);
    if (!res.success) return setError(res.message);
    setCompany((prev) => ({ ...prev, verification_status: res.status || 'PENDING', verification_reason: '' }));
  };

  const reason = String(company.verification_reason || '').trim();
  const views = {
    UNSUBMITTED: {
      Icon: ShieldCheck, tone: 'border-indigo-100 bg-indigo-50/60 text-[#3B00FF]',
      title: 'Get your company verified',
      text: 'Candidates trust verified companies more. Check that your company name, contact details and address are filled in, then send it for review.',
    },
    PENDING: {
      Icon: Clock, tone: 'border-amber-200 bg-amber-50/70 text-amber-600',
      title: 'Your company is being reviewed',
      text: 'Our team is checking your company details. You can still post jobs while you wait.',
    },
    REJECTED: {
      Icon: AlertCircle, tone: 'border-rose-200 bg-rose-50/70 text-rose-600',
      title: 'Your company was not verified',
      text: reason ? `Reason: ${reason}` : 'Please check your company details, fix anything that is missing or wrong, and send it again.',
    },
    SUSPENDED: {
      Icon: AlertCircle, tone: 'border-rose-200 bg-rose-50/70 text-rose-600',
      title: 'Your company account is suspended',
      text: reason ? `Reason: ${reason}` : 'Please contact the support team to find out why.',
    },
  };
  const view = views[status];
  if (!view) return null;
  const { Icon } = view;
  const canSend = status === 'UNSUBMITTED' || status === 'REJECTED';

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${view.tone.split(' ').slice(0, 2).join(' ')}`}>
      <div className="flex items-start gap-3 min-w-0">
        <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${view.tone.split(' ')[2]}`} />
        <div className="space-y-0.5 min-w-0">
          <p className="text-sm font-black text-slate-900">{view.title}</p>
          <p className="text-xs font-semibold text-slate-600 break-words">{view.text}</p>
          {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
        </div>
      </div>
      {canSend && (
        <div className="shrink-0 flex items-center gap-2">
          <Link
            to="/recruiter/company-profile/edit"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-extrabold transition-colors min-h-[44px]"
          >
            Edit details
          </Link>
          <button
            type="button"
            onClick={send}
            disabled={isSending}
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#3B00FF] hover:bg-[#3000D6] disabled:opacity-60 text-white text-xs font-extrabold transition-colors min-h-[44px] cursor-pointer"
          >
            {isSending ? 'Sending...' : status === 'REJECTED' ? 'Send again' : 'Send for review'}
          </button>
        </div>
      )}
    </div>
  );
}
