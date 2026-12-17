import { authenticatedFetch, API_BASE_URL } from './auth/adminAuthService';

// Every call resolves to { success, data } or { success: false, message }.
async function call(path, { method = 'GET', body } = {}, fallback = 'Something went wrong. Please try again.') {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/${path}`, {
      method,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) return { success: false, message: data?.detail || fallback };
    return { success: true, data };
  } catch {
    return { success: false, message: 'Unable to reach the server. Please try again.' };
  }
}

const post = (path, body, fallback) => call(path, { method: 'POST', body }, fallback);

// Chat
export const fetchThread = (side, applicationId) =>
  call(`${side}/applications/${applicationId}/messages/`, {}, 'Could not load messages.');
export const sendThreadMessage = (side, applicationId, message) =>
  post(`${side}/applications/${applicationId}/messages/`, { message }, 'Could not send the message.');
export const fetchUnreadMessages = () => call('recruiter/messages/unread/');
export const sendBulkMessage = (ids, message) =>
  post('recruiter/applications/bulk-message/', { ids, message }, 'Could not send the messages.');

// Interview slots
export const fetchOfferedSlots = (applicationId) =>
  call(`recruiter/applications/${applicationId}/slots/`, {}, 'Could not load the offered times.');
export const offerSlots = (applicationId, payload) =>
  post(`recruiter/applications/${applicationId}/slots/`, payload, 'Could not offer these times.');
export const cancelSlots = (applicationId) =>
  call(`recruiter/applications/${applicationId}/slots/`, { method: 'DELETE' }, 'Could not cancel the times.');
export const fetchCandidateEngagement = () => call('candidate/engagement/');
export const bookSlot = (slotId) => post(`candidate/interview-slots/${slotId}/book/`, {}, 'Could not book this time.');

// Candidate search
export const searchCandidates = (params) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== '' && value !== false && value != null),
  );
  return call(`recruiter/candidate-search/?${query}`, {}, 'Could not search candidates.');
};
export const contactCandidate = (id, payload) =>
  post(`recruiter/candidate-search/${id}/contact/`, payload, 'Could not contact this candidate.');
export const fetchVisibility = () => call('candidate/visibility/');
export const saveVisibility = (visible) =>
  call('candidate/visibility/', { method: 'PUT', body: { visible } }, 'Could not save your choice.');

// Job templates
export const fetchJobTemplates = () => call('recruiter/job-templates/', {}, 'Could not load templates.');
export const saveJobTemplate = (name, form) =>
  post('recruiter/job-templates/', { name, form }, 'Could not save the template.');
export const deleteJobTemplate = (id) =>
  call(`recruiter/job-templates/${id}/`, { method: 'DELETE' }, 'Could not delete the template.');
