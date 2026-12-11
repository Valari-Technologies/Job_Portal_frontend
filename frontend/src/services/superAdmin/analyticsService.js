import { fetchWithAuth } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export async function fetchAnalyticsDataService({ range = '30', state = 'all', district = 'all' } = {}) {
  try {
    const queryParams = new URLSearchParams({
      range: String(range),
      state: String(state)
    });
    if (district && district !== 'all') {
      queryParams.append('district', String(district));
    }

    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/analytics/?${queryParams.toString()}`);
    if (!response.ok) {
      throw new Error(`Analytics API returned status ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.warn("Analytics request failed:", error);
    throw error;
  }
}
