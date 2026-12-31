import { authenticatedFetch, getAuthenticatedUser } from '../auth/adminAuthService';
import { addRecruiterNotification } from './recruiterNotificationsService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
const COMMERCE_CACHE_KEY = 'statejobz_recruiter_commerce';

function getRecruiterCommerceStorageKey() {
  try {
    const user = getAuthenticatedUser();
    const email = (user?.email || '').toLowerCase().trim();
    return email ? `${COMMERCE_CACHE_KEY}_${email}` : COMMERCE_CACHE_KEY;
  } catch {
    return COMMERCE_CACHE_KEY;
  }
}

function getDefaultCommerceSummary() {
  return {
    currency: "INR",
    wallet: {
      balance: 0,
      formatted_balance: "₹0.00"
    },
    credits: {
      available: 0,
      total_allowance: 0,
      used: 0
    },
    current_plan: null,
    usage: {
      allowance: 0,
      used: 0,
      remaining: 0,
      is_unlimited: false
    },
    last_payment_method: null,
    transactions: [],
    usage_jobs: []
  };
}

export function saveRecruiterCommerceSummary(data, { silent = false } = {}) {
  const key = getRecruiterCommerceStorageKey();
  try {
    sessionStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem(key, JSON.stringify(data));
    if (!silent) {
      window.dispatchEvent(new Event('recruiter_commerce_updated'));
    }
  } catch (e) {
    console.error("Failed to save recruiter commerce summary:", e);
  }
}

export function getRecruiterCommerceSummary() {
  const key = getRecruiterCommerceStorageKey();
  try {
    const stored = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && parsed.credits) {
        if (!Array.isArray(parsed.usage_jobs)) parsed.usage_jobs = [];
        return parsed;
      }
    }
  } catch {}
  const defaults = getDefaultCommerceSummary();
  saveRecruiterCommerceSummary(defaults, { silent: true });
  return defaults;
}

export async function fetchCommerceSummaryService() {
  const key = getRecruiterCommerceStorageKey();
  try {
    const url = `${API_BASE_URL}/accounts/recruiter/commerce-summary/`;
    const response = await authenticatedFetch(url);
    if (response.ok) {
      const data = await response.json();
      if (data && data.credits) {
        if (!Array.isArray(data.usage_jobs)) data.usage_jobs = [];
        saveRecruiterCommerceSummary(data);
        return data;
      }
    }
  } catch {
    // The server did not answer; the caller is told below.
  }
  return { ...getRecruiterCommerceSummary(), loadFailed: true };
}

/**
 * Checks if the recruiter currently has a valid active plan and credits to post a job.
 */
export function checkRecruiterPlanStatus() {
  const commerce = getRecruiterCommerceSummary();
  const plan = commerce.current_plan || null;
  const credits = commerce.credits?.available ?? commerce.usage?.remaining ?? 0;
  const totalAllowance = commerce.credits?.total_allowance ?? commerce.usage?.allowance ?? 0;
  const usedCredits = commerce.credits?.used ?? commerce.usage?.used ?? 0;

  const creditsPerJob = plan?.credits_per_job || 1;

  let isExpired = false;
  let daysRemaining = 0;

  if (plan?.valid_until) {
    const expiryTime = new Date(plan.valid_until).getTime();
    if (!isNaN(expiryTime)) {
      const diffDays = Math.ceil((expiryTime - Date.now()) / (1000 * 60 * 60 * 24));
      daysRemaining = Math.max(0, diffDays);
      if (diffDays <= 0) {
        isExpired = true;
      }
    }
  }

  const hasActivePlan = !!(plan && plan.id);
  const canPostJob = hasActivePlan && !isExpired && credits >= creditsPerJob;

  return {
    hasActivePlan,
    planId: plan?.id || null,
    planName: plan?.name || 'No Active Plan',
    validUntil: plan?.valid_until || 'N/A',
    isExpired,
    daysRemaining,
    availableCredits: credits,
    creditsPerJob,
    totalAllowance,
    usedCredits,
    canPostJob
  };
}

/**
 * Deducts the plan's per-job credits when a job is published, logs to usage_jobs & transactions,
 * and triggers smart notifications.
 */
export async function deductJobCreditService({ jobId, jobTitle, listingDays = 30 }) {
  const commerce = getRecruiterCommerceSummary();
  const status = checkRecruiterPlanStatus();

  if (status.isExpired) {
    return {
      success: false,
      reason: 'PLAN_EXPIRED',
      message: `Your ${status.planName} expired on ${status.validUntil}. Please renew your plan to post jobs.`
    };
  }

  const cost = status.creditsPerJob;

  if (status.availableCredits < cost) {
    return {
      success: false,
      reason: 'NO_CREDITS',
      message: `You have exhausted all ${status.totalAllowance} job posting credits. Please select a plan to replenish credits.`
    };
  }

  const newAvailable = Math.max(0, commerce.credits.available - cost);
  const newUsed = (commerce.credits.used || 0) + cost;

  commerce.credits.available = newAvailable;
  commerce.credits.used = newUsed;

  if (commerce.usage) {
    commerce.usage.remaining = newAvailable;
    commerce.usage.used = newUsed;
  }

  const todayStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  // Add to Job Usage History
  const usageRecord = {
    id: jobId || `job_${Date.now()}`,
    title: jobTitle || 'Untitled Job Position',
    date: todayStr,
    credits_deducted: cost,
    credits_used: cost,
    duration_days: listingDays || commerce.current_plan?.duration_days || 30,
    remaining_balance: newAvailable,
    status: 'ACTIVE'
  };

  commerce.usage_jobs = [usageRecord, ...(commerce.usage_jobs || []).filter(j => j.id !== usageRecord.id)];

  // Add to Transactions log
  const txnRecord = {
    id: `TXN_${Date.now()}`,
    date: todayStr,
    description: `Job Posting: ${jobTitle || 'Job Position'} (-${cost} Credits)`,
    amount: 0,
    formatted_amount: `-${cost} Credits`,
    status: "SUCCESS",
    invoice_url: null
  };

  commerce.transactions = [txnRecord, ...(commerce.transactions || [])];

  // Save changes
  saveRecruiterCommerceSummary(commerce);

  // Dispatch In-App Notification
  try {
    await addRecruiterNotification({
      title: 'Job Published Successfully',
      message: `${cost} credit(s) used for "${jobTitle || 'Job Position'}". Remaining balance: ${newAvailable} credit(s).`,
      notification_type: 'JOB',
      reference_type: 'job',
      reference_id: jobId || null
    });

    // Low credit warning if balance is 2 or 1
    if (newAvailable <= 2 && newAvailable > 0) {
      await addRecruiterNotification({
        title: 'Low Job Credits Alert',
        message: `You only have ${newAvailable} job credit(s) left. Upgrade or buy credits to avoid hiring disruptions.`,
        notification_type: 'BILLING',
        reference_type: 'payment',
        reference_id: null
      });
    } else if (newAvailable === 0) {
      await addRecruiterNotification({
        title: 'Job Credits Exhausted',
        message: `You have used all job posting credits on your plan. Top up now to publish future jobs.`,
        notification_type: 'BILLING',
        reference_type: 'payment',
        reference_id: null
      });
    }
  } catch (err) {
    console.warn("Notification dispatch notice:", err);
  }

  return {
    success: true,
    remainingCredits: newAvailable,
    commerce
  };
}

const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
const CHECKOUT_METHODS = {
  upi: 'upi',
  card: 'card',
  netbanking: 'netbanking',
  net_banking: 'netbanking',
  wallet: 'wallet'
};

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT;
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

// Resolves with Razorpay's response after payment, or null if the popup is closed.
function openRazorpayCheckout(order, paymentMethod) {
  return new Promise((resolve) => {
    const method = CHECKOUT_METHODS[String(paymentMethod || '').toLowerCase()];
    const checkout = new window.Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.amount,
      currency: order.currency,
      name: 'TN Jobz',
      description: order.plan_name,
      prefill: { ...order.prefill, ...(method ? { method } : {}) },
      theme: { color: '#4f46e5' },
      handler: resolve,
      modal: { ondismiss: () => resolve(null) }
    });
    checkout.open();
  });
}

async function postJson(path, body) {
  const response = await authenticatedFetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, data };
}

/**
 * Pays for a plan with Razorpay Checkout. Credits are added by the backend only
 * after it has verified the payment.
 */
export async function subscribePlanService({ planId, paymentMethod }) {
  try {
    const order = await postJson('/accounts/recruiter/commerce/razorpay/order/', { plan_id: planId });
    if (!order.ok) {
      return { success: false, message: order.data?.detail || 'Could not start the payment.' };
    }

    if (!(await loadRazorpayCheckout())) {
      return { success: false, message: 'Could not load Razorpay. Check your connection and try again.' };
    }

    const payment = await openRazorpayCheckout(order.data, paymentMethod);
    if (!payment) {
      return { success: false, message: 'Payment was not completed.' };
    }

    const verified = await postJson('/accounts/recruiter/commerce/razorpay/verify/', payment);
    // 202: paid but not yet confirmed; the webhook will add the credits.
    if (!verified.ok || verified.status === 202) {
      return {
        success: false,
        message: verified.data?.detail || 'We could not confirm the payment. Check Payments in a few minutes.'
      };
    }

    const updatedCommerce = await fetchCommerceSummaryService();
    try {
      await addRecruiterNotification({
        title: 'Plan Activated Successfully',
        message: verified.data?.message || 'Your posting plan is now active.',
        notification_type: 'BILLING',
        reference_type: 'payment',
        reference_id: null
      });
    } catch {}

    return {
      success: true,
      message: verified.data?.message || 'Plan activated successfully!',
      commerce: updatedCommerce
    };
  } catch {
    return {
      success: false,
      message: 'Network error during payment. If money was debited, check Payments in a few minutes.'
    };
  }
}

export async function downloadInvoiceService(invoiceUrl, fileName) {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}${invoiceUrl}`);
    if (!response.ok) return false;
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName || 'receipt'}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
