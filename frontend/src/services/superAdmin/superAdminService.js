import { fetchWithAuth } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export async function fetchAdminsService(search = '') {
  try {
    const url = search 
      ? `${API_BASE_URL}/accounts/admins/?search=${encodeURIComponent(search)}`
      : `${API_BASE_URL}/accounts/admins/`;
    
    const response = await fetchWithAuth(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch admins: ${response.statusText}`);
    }

    const data = await response.json();
    const list = Array.isArray(data) ? data : (data.results || []);
    return list;
  } catch (error) {
    console.error("fetchAdminsService error:", error);
    throw error;
  }
}

export async function createAdminService(payload) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/create-user/`, {
      method: 'POST',
      body: JSON.stringify({
        name: payload.name || payload.full_name || payload.fullName,
        email: payload.email,
        password: payload.password,
        confirmPassword: payload.confirmPassword || payload.confirm_password,
        status: payload.status || payload.account_status || 'ACTIVE',
        role: 'ADMIN',
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      let message = 'Failed to create admin account.';
      if (typeof data === 'object' && data !== null) {
        if (data.email) {
          message = Array.isArray(data.email) ? data.email[0] : data.email;
        } else if (data.password) {
          message = Array.isArray(data.password) ? data.password[0] : data.password;
        } else if (data.confirmPassword) {
          message = Array.isArray(data.confirmPassword) ? data.confirmPassword[0] : data.confirmPassword;
        } else if (data.detail) {
          message = data.detail;
        } else if (data.message) {
          message = data.message;
        }
      }
      return { success: false, message, errors: data };
    }

    return { success: true, data };
  } catch {
    return {
      success: false,
      message: 'Network error. Please check server connection.',
    };
  }
}

export async function createCandidateService(payload) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/create-user/`, {
      method: 'POST',
      body: JSON.stringify({
        email: payload.email,
        password: payload.send_invite ? null : payload.password,
        confirm_password: payload.send_invite ? null : (payload.confirmPassword || payload.confirm_password),
        send_invite: Boolean(payload.send_invite),
        full_name: payload.full_name || payload.fullName,
        phone_number: payload.mobile_number || payload.phone_number,
        profile_photo: payload.profile_photo || null,
        role: 'CANDIDATE',
        status: payload.status || 'ACTIVE',
        date_of_birth: payload.dob || payload.date_of_birth,
        gender: payload.gender,
        location_id: payload.location_id,
        expected_salary_min: payload.salary_min !== undefined ? payload.salary_min : payload.expected_salary_min,
        expected_salary_max: payload.salary_max !== undefined ? payload.salary_max : payload.expected_salary_max,
        preferred_job_type: payload.job_type || payload.preferred_job_type || null,
        preferred_work_mode: payload.work_mode || payload.preferred_work_mode || null,
        preferred_work_mode_id: payload.work_mode_id || payload.preferred_work_mode_id || null,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      let message = 'Failed to create candidate account.';
      if (typeof data === 'object' && data !== null) {
        if (data.detail) {
          message = data.detail;
        } else if (data.message) {
          message = data.message;
        } else {
          const errorParts = Object.entries(data).map(([key, val]) => {
            const text = Array.isArray(val) ? val.join(' ') : String(val);
            return `${key}: ${text}`;
          });
          if (errorParts.length > 0) {
            message = errorParts.join(' | ');
          }
        }
      }
      return { success: false, message, errors: data };
    }

    return { success: true, data };
  } catch {
    return {
      success: false,
      message: 'Network error. Please check server connection.',
    };
  }
}

export async function fetchCandidatesService(params = {}) {
  try {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.state && params.state !== 'All') query.append('state', params.state);
    if (params.district && params.district !== 'All') query.append('district', params.district);
    if (params.status && params.status !== 'All') query.append('status', params.status);
    if (params.profile_status && params.profile_status !== 'All') query.append('profile_status', params.profile_status);

    const url = `${API_BASE_URL}/accounts/candidates/?${query.toString()}`;
    const response = await fetchWithAuth(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch candidates: ${response.statusText}`);
    }

    const data = await response.json();
    const list = Array.isArray(data) ? data : (data.results || []);
    return list;
  } catch (error) {
    console.error("fetchCandidatesService error:", error);
    throw error; // the page shows its Retry screen instead of an empty list
  }
}

export async function fetchEmployersService(params = {}) {
  try {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.state && params.state !== 'All') query.append('state', params.state);
    if (params.district && params.district !== 'All') query.append('district', params.district);
    if (params.status && params.status !== 'All') query.append('status', params.status);
    if (params.profile_status && params.profile_status !== 'All') query.append('profile_status', params.profile_status);
    if (params.verification_status && params.verification_status !== 'All') query.append('verification_status', params.verification_status);
    if (params.trust_level && params.trust_level !== 'All') {
      // UI labels -> backend trust level codes
      const trustMap = { 'New': 'NEW', 'Building trust': 'BASIC', 'Trusted employer': 'TRUSTED,HIGH' };
      query.append('trust_level', trustMap[params.trust_level] || params.trust_level);
    }
    if (params.job_status && params.job_status !== 'All') query.append('job_status', params.job_status);

    const url = `${API_BASE_URL}/accounts/employers/?${query.toString()}`;
    const response = await fetchWithAuth(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch employers: ${response.statusText}`);
    }

    const data = await response.json();
    const list = Array.isArray(data) ? data : (data.results || []);
    return list;
  } catch (error) {
    console.error("fetchEmployersService error:", error);
    throw error; // the page shows its Retry screen instead of an empty list
  }
}

export async function updateEmployerTrustService(employerId, trustLevel) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/employers/${employerId}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trust_level: trustLevel })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || data.message || "Failed to update employer trust level." };
    }
    return { success: true, employer: data.employer || data };
  } catch (error) {
    console.error("updateEmployerTrustService error:", error);
    return { success: false, message: "Network error occurred while updating trust level." };
  }
}

export async function updateEmployerStatusService(employerId, accountStatus) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/employers/${employerId}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: accountStatus })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || data.message || "Failed to update account status." };
    }
    return { success: true, employer: data.employer || data };
  } catch (error) {
    console.error("updateEmployerStatusService error:", error);
    return { success: false, message: "Network error occurred while updating account status." };
  }
}

export async function deleteEmployerService(employerId) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/employers/${employerId}/`, {
      method: 'DELETE',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || data.message || 'Failed to delete employer.' };
    }
    return { success: true, data };
  } catch {
    return { success: false, message: 'Network error. Please check server connection.' };
  }
}

export async function fetchDeletionRequestsService() {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/deletion-requests/?status=PENDING`);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { success: false, results: [] };
    return { success: true, results: data.results || [] };
  } catch {
    return { success: false, results: [] };
  }
}

export async function decideDeletionRequestService(requestId, decision, note = '') {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/deletion-requests/${requestId}/decision/`, {
      method: 'POST',
      body: JSON.stringify({ decision, note }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { success: false, message: data.detail || 'Failed to answer the request.' };
    return { success: true, data };
  } catch {
    return { success: false, message: 'Network error. Please check server connection.' };
  }
}

export async function deleteCandidateService(userId) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/candidates/${userId}/`, {
      method: 'DELETE',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || data.message || 'Failed to delete candidate.' };
    }
    return { success: true, data };
  } catch {
    return { success: false, message: 'Network error. Please check server connection.' };
  }
}

export async function updateUserStatusService(userId, status) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/users/${userId}/status/`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || data.message || 'Failed to update account status.' };
    }
    return { success: true, data };
  } catch {
    return { success: false, message: 'Network error. Please check server connection.' };
  }
}

export async function searchAdminRecordsService(query, signal) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/search/?q=${encodeURIComponent(query)}`, { signal });
    if (!response.ok) {
      throw new Error(`Search failed: ${response.statusText}`);
    }
    const data = await response.json();
    return Array.isArray(data.results) ? data.results : [];
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    console.error('searchAdminRecordsService error:', error);
    return [];
  }
}

export async function createEmployerService(payload) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/create-user/`, {
      method: 'POST',
      body: JSON.stringify({
        email: payload.account_email || payload.email,
        password: payload.password,
        confirm_password: payload.confirmPassword || payload.confirm_password,
        full_name: payload.primary_contact_name || payload.full_name || payload.fullName,
        role: 'HR',
        status: payload.status || 'ACTIVE',
        company_name: payload.company_name,
        company_email: payload.company_email,
        company_phone: payload.company_phone,
        company_website: payload.website || payload.company_website,
        company_address: payload.company_address || [payload.locality, payload.city, payload.district, payload.state].filter(Boolean).join(', '),
        company_description: payload.company_description,
        company_logo: payload.company_logo || payload.profile_photo || payload.profilePhoto,
        profile_photo: payload.profile_photo || payload.company_logo || payload.profilePhoto,
        location_id: payload.location_id,
        designation: payload.designation,
        phone_number: payload.mobile_number || payload.phone_number,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      let message = 'Failed to create employer account.';
      if (typeof data === 'object' && data !== null) {
        if (data.email) {
          message = Array.isArray(data.email) ? data.email.join(' ') : data.email;
        } else if (data.password) {
          message = Array.isArray(data.password) ? data.password.join(' ') : data.password;
        } else if (data.confirmPassword || data.confirm_password) {
          const field = data.confirmPassword || data.confirm_password;
          message = Array.isArray(field) ? field.join(' ') : field;
        } else if (data.company_name) {
          message = Array.isArray(data.company_name) ? data.company_name.join(' ') : data.company_name;
        } else if (data.company_email) {
          message = Array.isArray(data.company_email) ? data.company_email.join(' ') : data.company_email;
        } else if (data.phone_number || data.mobile_number) {
          const phoneField = data.phone_number || data.mobile_number;
          message = Array.isArray(phoneField) ? phoneField.join(' ') : phoneField;
        } else if (data.non_field_errors) {
          message = Array.isArray(data.non_field_errors) ? data.non_field_errors.join(' ') : data.non_field_errors;
        } else if (data.detail) {
          message = data.detail;
        } else if (data.message) {
          message = data.message;
        } else {
          const firstKey = Object.keys(data)[0];
          if (firstKey) {
            const val = data[firstKey];
            message = `${firstKey}: ${Array.isArray(val) ? val.join(' ') : val}`;
          }
        }
      }
      return { success: false, message, errors: data };
    }

    return { success: true, data };
  } catch {
    return {
      success: false,
      message: 'Network error. Please check server connection.',
    };
  }
}

import { createCategory, createSkill } from './categorySkillService';

export async function createCategoryService(payload) {
  return await createCategory(payload);
}

export async function createLocationService(payload) {
  console.log("Future Create Location POST payload:", payload);
  return { success: true };
}

export async function requestAdminEmailChangeService({ new_email, reason = '' }) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/admin/request-email-change/`, {
      method: 'POST',
      body: JSON.stringify({ new_email, reason }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errMsg = data?.new_email?.[0] || data?.detail || data?.message || 'Failed to submit email change request.';
      return { success: false, message: errMsg };
    }
    return { success: true, data };
  } catch {
    return { success: false, message: 'Network error. Please check server connection.' };
  }
}

export async function updateAdminEmailService(userId, email) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/super-admin/admins/${userId}/email/`, {
      method: 'PATCH',
      body: JSON.stringify({ email }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errMsg = data?.email?.[0] || data?.detail || data?.message || 'Failed to update admin email.';
      return { success: false, message: errMsg };
    }
    return { success: true, data };
  } catch {
    return { success: false, message: 'Network error. Please check server connection.' };
  }
}

export async function createSkillService(payload) {
  return await createSkill(payload);
}
