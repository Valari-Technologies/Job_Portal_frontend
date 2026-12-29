/**
 * Super Admin Profile Service
 * 
 * Handles reading and updating the Super Admin profile and account settings.
 * Uses local storage for frontend persistence while awaiting backend integration.
 * 
 * Django Backend Integration Boundary:
 * - GET /api/v1/users/me/ -> Fetch authenticated user details. Must verify SUPER_ADMIN role & ownership.
 * - PATCH /api/v1/users/me/ -> Update profile details (full_name, mobile_number, profile_picture).
 * - POST /api/v1/auth/password/change/ -> Securely change user password.
 * - GET /api/v1/users/me/settings/ -> Fetch user preferences & 2FA status.
 * - PATCH /api/v1/users/me/settings/ -> Update preferences (language, timezone, notifications).
 */

import { fetchWithAuth, getAuthenticatedUser } from '../auth/adminAuthService';
import { getPasswordProblem } from '../../utils/passwordPolicy';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
const PROFILE_STORAGE_KEY = 'statejobz_super_admin_profile';
const PLACEHOLDER_EMAIL = 'admin@statejobz.tn.gov';

const DEFAULT_SUPER_ADMIN_PROFILE = {
  id: 'sa_usr_001',
  full_name: 'Super Admin',
  email: '',
  mobile_number: '',
  profile_picture: null, // Data URL or URL string
  role: 'SUPER_ADMIN',
  role_display: 'Super Admin',
  account_status: 'ACTIVE',
  verification_state: 'Verified',
  email_verified: true,
  mobile_verified: true,
  last_login: '',
  created_at: '',
  
  // Settings & Preferences
  display_name: 'Super Admin',
  location: 'All India',
  state: 'All India',
  district: '',
  location_user_set: false,
  preferred_language: 'en-US',
  time_zone: 'Asia/Kolkata',
  date_format: 'DD/MM/YYYY',
  
  // Security
  two_factor_enabled: false,
  two_factor_mandatory: false,
  security_alerts_enabled: true,

  // Notification Preferences
  notification_preferences: {
    in_app: true,
    email: true,
    security_alerts: true, // Mandatory
    admin_events: true,
    employer_verifications: true,
    job_moderation: true,
    system_updates: true
  },

  // Session Info
  active_sessions: []
};

// Helper: load stored profile or initialize with default
function loadStoredProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(DEFAULT_SUPER_ADMIN_PROFILE));
      return { ...DEFAULT_SUPER_ADMIN_PROFILE };
    }
    const parsed = JSON.parse(raw);
    const merged = {
      ...DEFAULT_SUPER_ADMIN_PROFILE,
      ...parsed,
      location: parsed.location || 'All India'
    };
    // A location the Super Admin never picked (old placeholder default) means "All India"
    if (!parsed.location_user_set) {
      merged.location = 'All India';
      merged.state = 'All India';
      merged.district = '';
    }
    if (!merged.email || merged.email === PLACEHOLDER_EMAIL || merged.email.includes('statejobz.tn.gov')) {
      const authUser = getAuthenticatedUser();
      merged.email = authUser?.email || '';
    }
    return merged;
  } catch (err) {
    console.error('Error loading Super Admin profile from storage:', err);
    return { ...DEFAULT_SUPER_ADMIN_PROFILE };
  }
}

// Save profile to storage
function saveProfileToStorage(profile) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch (err) {
    console.error('Error saving Super Admin profile to storage:', err);
  }
}

/**
 * Fetch Super Admin Profile
 */
export async function getSuperAdminProfile() {
  const stored = loadStoredProfile();
  // Name, mobile, email and sign-in times come from the account in the database.
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/me/`);
    if (response.ok) {
      return { ...stored, ...fromAccount(await response.json(), stored) };
    }
  } catch (err) {
    console.warn('Could not load Super Admin identity from backend:', err);
  }
  return stored;
}

function fromAccount(me, stored) {
  const name = `${me.first_name || ''} ${me.last_name || ''}`.trim() || stored.full_name;
  return {
    id: me.id ?? stored.id,
    email: me.email || '',
    full_name: name,
    mobile_number: me.phone_number || '',
    last_login: me.last_login ? new Date(me.last_login).toLocaleString('en-IN') : '',
    created_at: me.date_joined || ''
  };
}

/**
 * Update Super Admin Profile Personal Info
 */
export async function updateSuperAdminProfile(data) {
  const account = {};
  if (data.full_name !== undefined) {
    const [first, ...rest] = data.full_name.trim().split(/\s+/);
    account.first_name = first || '';
    account.last_name = rest.join(' ');
  }
  if (data.mobile_number !== undefined) account.phone_number = data.mobile_number.trim();

  let saved = {};
  if (Object.keys(account).length) {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/me/`, {
      method: 'PATCH',
      body: JSON.stringify(account)
    });
    if (!response.ok) throw new Error('Could not save your profile.');
    saved = fromAccount(await response.json(), loadStoredProfile());
  }

  const current = loadStoredProfile();
  const updated = {
    ...current,
    ...saved,
    display_name: data.display_name !== undefined ? data.display_name.trim() : current.display_name,
    location: data.location !== undefined ? data.location.trim() : (current.location || 'All India'),
    state: data.state !== undefined ? data.state.trim() : current.state,
    district: data.district !== undefined ? data.district.trim() : current.district,
    location_user_set: current.location_user_set || (data.location !== undefined && data.location.trim() !== current.location)
  };

  saveProfileToStorage(updated);
  return updated;
}

const RECENT_LOCATIONS_KEY = 'statejobz_super_admin_recent_locations';

export const DEFAULT_RECENT_LOCATIONS = [
  { label: 'Tamil Nadu', state: 'Tamil Nadu', district: '' },
  { label: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  { label: 'Coimbatore', state: 'Tamil Nadu', district: 'Coimbatore' },
  { label: 'Erode', state: 'Tamil Nadu', district: 'Erode' },
  { label: 'Tirunelveli', state: 'Tamil Nadu', district: 'Tirunelveli' },
];

export function getRecentAdminLocations() {
  try {
    const raw = localStorage.getItem(RECENT_LOCATIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 5);
      }
    }
  } catch (e) {
    // ignore
  }
  return DEFAULT_RECENT_LOCATIONS;
}

export function saveRecentAdminLocation(state, district = '') {
  if (!state || state.toLowerCase() === 'all india') return getRecentAdminLocations();
  const cleanState = String(state).trim();
  const cleanDistrict = String(district || '').trim();
  const label = cleanDistrict || cleanState;
  
  const entry = {
    label,
    state: cleanState,
    district: cleanDistrict
  };

  const current = getRecentAdminLocations();
  const filtered = current.filter(item =>
    !(item.state.toLowerCase() === cleanState.toLowerCase() &&
      (item.district || '').toLowerCase() === cleanDistrict.toLowerCase())
  );
  const updated = [entry, ...filtered].slice(0, 5);
  try {
    localStorage.setItem(RECENT_LOCATIONS_KEY, JSON.stringify(updated));
  } catch (e) {
    // ignore
  }
  return updated;
}

/**
 * Update Super Admin Location directly
 */
export async function updateSuperAdminLocation(location, state = '', district = '') {
  const current = loadStoredProfile();
  const locStr = String(location || '').trim();
  const isAllIndia = !locStr || locStr.toLowerCase() === 'all india' || locStr.toLowerCase() === 'india';
  
  if (!isAllIndia && (state || district)) {
    saveRecentAdminLocation(state, district);
  }

  const updated = {
    ...current,
    location: isAllIndia ? 'All India' : locStr,
    state: isAllIndia ? 'All India' : (state ? String(state).trim() : current.state),
    district: isAllIndia ? '' : String(district || '').trim(),
    location_user_set: true
  };
  saveProfileToStorage(updated);
  return updated;
}

/**
 * Update Super Admin Profile Picture
 * Accepts Blob or Base64 data string
 */
export async function updateSuperAdminProfilePicture(imageBlobOrUrl) {
  await new Promise(resolve => setTimeout(resolve, 300));
  const current = loadStoredProfile();

  let pictureUrl = imageBlobOrUrl;
  if (imageBlobOrUrl instanceof Blob) {
    pictureUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(imageBlobOrUrl);
    });
  }

  const updated = {
    ...current,
    profile_picture: pictureUrl
  };

  saveProfileToStorage(updated);
  return updated;
}

/**
 * Remove Super Admin Profile Picture
 */
export async function removeSuperAdminProfilePicture() {
  await new Promise(resolve => setTimeout(resolve, 200));
  const current = loadStoredProfile();

  const updated = {
    ...current,
    profile_picture: null
  };

  saveProfileToStorage(updated);
  return updated;
}

/**
 * Update Super Admin General Settings
 */
export async function updateSuperAdminSettings(settingsData) {
  await new Promise(resolve => setTimeout(resolve, 250));
  const current = loadStoredProfile();

  const updated = {
    ...current,
    preferred_language: settingsData.preferred_language || current.preferred_language,
    time_zone: settingsData.time_zone || current.time_zone,
    date_format: settingsData.date_format || current.date_format,
    display_name: settingsData.display_name || current.display_name,
    security_alerts_enabled: settingsData.security_alerts_enabled !== undefined 
      ? settingsData.security_alerts_enabled 
      : current.security_alerts_enabled,
    notification_preferences: {
      ...current.notification_preferences,
      ...(settingsData.notification_preferences || {})
    }
  };

  saveProfileToStorage(updated);
  return updated;
}

/**
 * Change Super Admin Password
 */
export async function changeSuperAdminPassword({ currentPassword, newPassword, confirmPassword }) {
  if (!currentPassword || !newPassword) {
    throw new Error('Current password and new password are required.');
  }

  if (getPasswordProblem(newPassword)) {
    throw new Error(getPasswordProblem(newPassword));
  }

  const response = await fetchWithAuth(`${API_BASE_URL}/accounts/change-password/`, {
    method: 'POST',
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
      confirm_new_password: confirmPassword ?? newPassword,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.message || 'Unable to update password. Please check your current password.');
  }

  return data;
}

/**
 * Revoke Other Active Sessions
 */
export async function revokeOtherSessions() {
  await new Promise(resolve => setTimeout(resolve, 300));
  const current = loadStoredProfile();

  const updated = {
    ...current,
    active_sessions: current.active_sessions.filter(s => s.is_current)
  };

  saveProfileToStorage(updated);
  return updated;
}
