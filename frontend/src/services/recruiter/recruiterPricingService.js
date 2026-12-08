// Future Django integration:
// Load active PricingPlan records from the backend database.
// Endpoint boundary (when confirmed): GET /api/v1/pricing-plans/

// Keep in step with PLANS in the backend (accounts/api/payments.py),
// which decides what is actually charged.
export function getPostingPlans() {
  return [
    {
      id: 'basic',
      name: 'Basic',
      price: 1,
      formatted_price: '₹ 1',
      duration_days: 30,
      credits: 8,
      credits_per_job: 4,
      is_free: false,
      features: [
        '8 Job Posting Credits included',
        '4 credits per job posting',
        '7 days active listing per job',
        'Standard search visibility',
        'Candidate Profile & Resume access'
      ]
    },
    {
      id: 'professional',
      name: 'Professional',
      price: 2,
      formatted_price: '₹ 2',
      duration_days: 30,
      credits: 8,
      credits_per_job: 2,
      recommended: true,
      is_free: false,
      features: [
        '8 Job Posting Credits included',
        '2 credits per job posting',
        '30 days active listing per job',
        'Featured listing tag',
        'Priority candidate search placement',
        'Social network sharing'
      ]
    },
    {
      id: 'premium',
      name: 'Premium',
      price: 3,
      formatted_price: '₹ 3',
      duration_days: 60,
      credits: 10,
      credits_per_job: 2,
      is_free: false,
      features: [
        '10 Job Posting Credits included',
        '2 credits per job posting',
        '60 days active listing per job',
        'Top of search placement',
        'Direct email blast to matching candidates',
        'Dedicated account support'
      ]
    }
  ];
}
