import { fetchWithAuth } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
export async function fetchJobReviewsService(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.append('search', params.search);
  if (params.status) query.append('status', params.status);
  if (params.category_id) query.append('category_id', params.category_id);
  if (params.employer_id) query.append('employer_id', params.employer_id);
  if (params.page) query.append('page', params.page);

  const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/job-reviews/?${query.toString()}`);
  if (!response.ok) throw new Error('Could not load the job review queue.');
  const data = await response.json();
  const results = data.results || (Array.isArray(data) ? data : []);
  const count = data.count ?? results.length;
  return { results, count, totalPages: Math.max(1, Math.ceil(count / 10)) };
}

export async function reviewJobDecisionService(jobId, payload) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/jobs/${jobId}/review/`, {
      method: 'POST',
      body: JSON.stringify({
        action: payload.action,
        reason: payload.reason || payload.notes,
        notes: payload.notes || payload.reason,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { success: false, message: data.detail || 'The decision could not be saved.' };
    return { success: true, data };
  } catch {
    return { success: false, message: 'Network error. The decision was not saved.' };
  }
}

/** When anything in each tab last changed (for the red "new" dots). Null if it cannot be read. */
export async function fetchJobReviewActivity() {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/job-reviews/activity/`);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
