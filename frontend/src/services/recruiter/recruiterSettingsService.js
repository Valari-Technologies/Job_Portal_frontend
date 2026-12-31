// Never replace missing backend data with hardcoded frontend records.

import { authenticatedFetch } from '../auth/adminAuthService';
import { blobToCompressedDataUrl } from './recruiterProfileService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export async function getGeneralSettings() {
  let user = {};
  let loadFailed = false;
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/me/`);
    if (response.ok) user = await response.json();
    else loadFailed = true;
  } catch (err) {
    console.warn("getGeneralSettings error:", err);
    loadFailed = true;
  }
  return {
    loadFailed,
    avatar_url: user.company_logo || user.profile_photo || null,
    full_name: user.full_name || "",
    email: user.email || "",
    email_editable: false
  };
}

/**
 * Saves the name and, when avatarUrl is given, the avatar (which is also the
 * company logo). avatarUrl: undefined keeps it, null removes it.
 * Sends only these fields, so the rest of the company profile is left alone.
 */
export async function updateGeneralSettings({ fullName, avatarUrl }) {
  if (!fullName.trim()) {
    return { success: false, message: 'Please enter your full name.' };
  }
  try {
    const payload = { full_name: fullName.trim() };
    if (avatarUrl !== undefined) {
      payload.company_logo = avatarUrl
        ? await blobToCompressedDataUrl(await (await fetch(avatarUrl)).blob())
        : '';
    }
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/employer/profile/`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || 'Failed to save settings.' };
    }
    return { success: true, full_name: data.full_name, avatar_url: data.company_logo || null };
  } catch (err) {
    console.warn("updateGeneralSettings error:", err);
    return { success: false, message: 'Could not save settings. Please try again.' };
  }
}

export async function getNotificationPreferences() {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/employer/notification-preferences/`);
    if (!response.ok) return null;
    return await response.json();
  } catch (err) {
    console.warn("getNotificationPreferences error:", err);
    return null;
  }
}

export async function updateNotificationPreferences(prefs) {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/employer/notification-preferences/`, {
      method: 'PUT',
      body: JSON.stringify(prefs)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || 'Failed to save notification preferences.' };
    }
    return { success: true, prefs: data };
  } catch (err) {
    console.warn("updateNotificationPreferences error:", err);
    return { success: false, message: 'Could not save notification preferences. Please try again.' };
  }
}

export async function changePassword({ currentPassword, newPassword, confirmNewPassword }) {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/change-password/`, {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_new_password: confirmNewPassword
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || 'Failed to update password.' };
    }
    return { success: true, message: data.message || 'Password updated successfully.' };
  } catch (err) {
    console.warn("changePassword error:", err);
    return { success: false, message: 'Network error while updating password. Please check your connection.' };
  }
}
