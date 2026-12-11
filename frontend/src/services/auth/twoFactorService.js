import { API_BASE_URL, authenticatedFetch } from './adminAuthService';

async function call(path, body) {
  try {
    const res = await authenticatedFetch(`${API_BASE_URL}/accounts/2fa/${path}`,
      body ? { method: 'POST', body: JSON.stringify(body) } : {});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { success: false, message: data.detail || 'Request failed.' };
    return { success: true, data };
  } catch {
    return { success: false, message: 'Network error. Please try again.' };
  }
}

export const getTwoFactorStatus = () => call('');
export const startTwoFactorSetup = (password) => call('setup/', { password });
export const enableTwoFactor = (code) => call('enable/', { code });
export const disableTwoFactor = (password, code) => call('disable/', { password, code });
