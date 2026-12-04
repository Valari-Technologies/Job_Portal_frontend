import { CreditCard, Smartphone, Landmark } from 'lucide-react';

const METHOD_META = {
  UPI: { badge: 'UPI', label: 'UPI Payment', icon: Smartphone },
  CARD: { badge: 'CARD', label: 'Credit / Debit Card', icon: CreditCard },
  NET_BANKING: { badge: 'NET', label: 'Net Banking', icon: Landmark },
};

export default function PaymentMethodCard({ lastMethod }) {
  const methodType = String(lastMethod?.type || '').toUpperCase();
  const meta = METHOD_META[methodType] || { badge: methodType || 'PAY', label: lastMethod?.label || methodType || 'Payment Method', icon: CreditCard };
  const Icon = meta.icon;

  return (
    <div className="bg-white rounded-2xl border border-slate-150 p-6 space-y-4 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-slate-500" />
          <h3 className="text-xs font-black text-slate-500 uppercase tracking-wider">Payment Method</h3>
        </div>
      </div>

      {lastMethod && methodType ? (
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 flex items-center gap-4">
          <div className="h-10 w-12 rounded-lg bg-indigo-600 text-white font-black text-xs flex items-center justify-center gap-1 tracking-wider shrink-0">
            <Icon className="h-3.5 w-3.5" />
            <span>{meta.badge}</span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900 truncate">{lastMethod.label || meta.label}</p>
            <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
              {lastMethod.used_at ? `Used on ${lastMethod.used_at}` : 'Used for last plan purchase'}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-center">
          <p className="text-xs font-semibold text-slate-500">No payment method used yet.</p>
        </div>
      )}
    </div>
  );
}
