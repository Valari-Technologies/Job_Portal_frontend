import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ArrowLeft, ArrowRight, Lock, Smartphone, CreditCard, Landmark } from 'lucide-react';
import { JobWizardContext } from './JobWizardContext.js';
import { getPostingPlans } from '../../../../services/recruiter/recruiterPricingService';
import {
  checkRecruiterPlanStatus,
  fetchCommerceSummaryService,
  subscribePlanService,
} from '../../../../services/recruiter/recruiterCommerceService';

const PAYMENT_OPTIONS = [
  { id: 'UPI', label: 'UPI', desc: 'Google Pay, PhonePe, Paytm, BHIM', icon: Smartphone },
  { id: 'CARD', label: 'Card', desc: 'Credit or Debit Card', icon: CreditCard },
  { id: 'NET_BANKING', label: 'Net Banking', desc: 'All major Indian banks', icon: Landmark },
];

export default function PostingPlanSelection({ source }) {
  const navigate = useNavigate();
  const isPaymentsMode = source === 'payments';
  const { selectedPlan, setSelectedPlan } = useContext(JobWizardContext);
  const [plans] = useState(() => getPostingPlans());
  const [planStatus, setPlanStatus] = useState(() => checkRecruiterPlanStatus());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    fetchCommerceSummaryService().then(() => {
      setPlanStatus(checkRecruiterPlanStatus());
    });
  }, []);

  const isCurrentPlanStillActive =
    isPaymentsMode && planStatus.hasActivePlan && !planStatus.isExpired && planStatus.availableCredits > 0;

  const handleNext = async () => {
    if (!selectedPlan || isCurrentPlanStillActive) return;

    if (isPaymentsMode) {
      setIsSubscribing(true);
      setErrorMessage('');
      try {
        const res = await subscribePlanService({
          planId: selectedPlan.id,
          paymentMethod: selectedPlan.is_free ? 'FREE' : paymentMethod,
        });
        if (res.success) {
          navigate('/recruiter/payments');
        } else {
          setErrorMessage(res.message || 'Failed to activate plan.');
        }
      } catch {
        setErrorMessage('Could not activate plan. Please try again.');
      } finally {
        setIsSubscribing(false);
      }
      return;
    }

    navigate('/recruiter/jobs/create/payment');
  };

  return (
    <div className="space-y-8 bg-white rounded-2xl border border-slate-150 p-6 sm:p-8 shadow-xs">
      {/* Header */}
      <div>
        <h2 className="text-xl md:text-2xl font-black text-indigo-950 tracking-tight">
          {isPaymentsMode ? 'Select Posting Plan & Credits' : 'Select Posting Plan'}
        </h2>
        <p className="text-xs md:text-sm font-bold text-slate-450 mt-1">
          {isPaymentsMode
            ? 'Choose a plan to replenish job posting credits and upgrade candidate outreach features.'
            : 'Choose the visibility that matches your hiring urgency.'}
        </p>
      </div>

      {isCurrentPlanStillActive && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold rounded-xl flex items-start gap-2.5">
          <Lock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Your <strong>{planStatus.planName}</strong> is currently active with{' '}
            <strong>{planStatus.availableCredits}</strong> credit(s) remaining (valid until {planStatus.validUntil}).
            You can choose and purchase a new plan once your current plan is finished or expired.
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs font-bold rounded-xl">
          {errorMessage}
        </div>
      )}

      {/* Plan Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative pt-4">
        {plans.map((plan) => {
          const isSelected = selectedPlan?.id === plan.id;

          return (
            <div
              key={plan.id}
              onClick={() => setSelectedPlan(plan)}
              className={`relative rounded-2xl p-6 flex flex-col justify-between transition-all cursor-pointer border ${
                isSelected
                  ? 'border-2 border-indigo-600 bg-indigo-50/20 shadow-md ring-4 ring-indigo-100'
                  : 'border-slate-200 bg-white hover:border-indigo-300 shadow-xs'
              }`}
            >
              {/* Recommended Badge */}
              {plan.recommended && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-indigo-600 text-white font-extrabold text-[10px] uppercase tracking-wider shadow-xs">
                  Recommended
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-slate-805">{plan.name}</h3>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className={`text-3xl font-black ${plan.is_free ? 'text-emerald-600' : 'text-slate-900'}`}>
                      {plan.formatted_price}
                    </span>
                    {!plan.is_free && <span className="text-xs font-bold text-slate-450">/month</span>}
                  </div>
                </div>

                <div className="h-px bg-slate-100 w-full" />

                {/* Feature list */}
                <ul className="space-y-2.5">
                  {plan.features.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs font-semibold text-slate-700">
                      <div className={`h-4.5 w-4.5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected ? 'bg-indigo-600 text-white' : 'bg-emerald-100 text-emerald-600'
                      }`}>
                        <Check className="h-3 w-3 stroke-[3]" />
                      </div>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Select Button */}
              <div className="mt-6 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPlan(plan);
                  }}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                      : 'bg-white border border-indigo-600 text-indigo-600 hover:bg-indigo-50'
                  }`}
                >
                  {isSelected ? `Selected (${plan.name})` : `Select ${plan.name}`}
                </button>
              </div>

            </div>
          );
        })}
      </div>

      {/* Payment Method Selector for Paid Plans */}
      {isPaymentsMode && selectedPlan && !selectedPlan.is_free && !isCurrentPlanStillActive && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-black text-slate-900">Select Payment Method</h3>
            <p className="text-xs font-medium text-slate-500">Choose how you want to pay for {selectedPlan.name}.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PAYMENT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = paymentMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPaymentMethod(opt.id)}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/70 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-indigo-200'
                  }`}
                >
                  <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-900">{opt.label}</p>
                    <p className="text-[11px] font-medium text-slate-500 truncate">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Actions */}
      <div className="flex items-center justify-between pt-6 border-t border-slate-100">
        <button
          type="button"
          onClick={() => navigate(isPaymentsMode ? '/recruiter/payments' : '/recruiter/jobs/create')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          disabled={!selectedPlan || isSubscribing || isCurrentPlanStillActive}
          onClick={handleNext}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-xs font-bold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-100 min-h-[44px] cursor-pointer"
        >
          {isSubscribing ? (
            <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}
          <span>
            {isSubscribing
              ? 'Processing...'
              : isPaymentsMode
              ? selectedPlan?.is_free
                ? 'Activate Plan (Free)'
                : `Subscribe & Activate (${selectedPlan?.formatted_price})`
              : 'Next: Review & Payment'}
          </span>
        </button>
      </div>

    </div>
  );
}
