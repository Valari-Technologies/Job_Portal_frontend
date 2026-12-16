import { authenticatedFetch } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

/**
 * Live hiring analytics for the signed-in recruiter.
 * range: '7' | '30' | '90' | 'all', jobId: 'ALL' or a job id.
 */
export async function fetchRecruiterAnalytics({ range = '30', jobId = 'ALL' } = {}) {
  const params = new URLSearchParams({ range });
  if (jobId !== 'ALL') params.set('job_id', jobId);

  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/recruiter/analytics/?${params}`);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: body.detail || 'Unable to load analytics.' };
    }
    return { success: true, data: body };
  } catch {
    return { success: false, message: 'Unable to reach the server. Please try again.' };
  }
}
