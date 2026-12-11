import { API_BASE_URL, authenticatedFetch } from '../auth/adminAuthService';

// Plans, prices and their features come from the server, which also charges for them.
export async function fetchPostingPlans() {
  const res = await authenticatedFetch(`${API_BASE_URL}/accounts/recruiter/commerce/plans/`);
  if (!res.ok) throw new Error('Could not load posting plans.');
  return res.json();
}
