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
export const remindSlots = (applicationId) =>
  post(`recruiter/applications/${applicationId}/slots/remind/`, undefined, 'Could not send the reminder.');
export const fetchCandidateEngagement = () => call('candidate/engagement/');
export const bookSlot = (slotId) => post(`candidate/interview-slots/${slotId}/book/`, {}, 'Could not book this time.');

// Job offers
export const fetchOffers = (applicationId) =>
  call(`recruiter/applications/${applicationId}/offer/`, {}, 'Could not load the offers.');
export const sendOffer = (applicationId, payload) =>
  post(`recruiter/applications/${applicationId}/offer/`, payload, 'Could not send the offer.');
export const withdrawOffer = (applicationId) =>
  call(`recruiter/applications/${applicationId}/offer/`, { method: 'DELETE' }, 'Could not withdraw the offer.');
export const respondToOffer = (offerId, action, reason = '') =>
  post(`candidate/offers/${offerId}/respond/`, { action, reason }, 'Could not send your answer.');

// Interview scorecards
export const fetchFeedback = (applicationId) =>
  call(`recruiter/applications/${applicationId}/feedback/`, {}, 'Could not load the feedback.');
export const addFeedback = (applicationId, payload) =>
  post(`recruiter/applications/${applicationId}/feedback/`, payload, 'Could not save the feedback.');
export const deleteFeedback = (id) =>
  call(`recruiter/feedback/${id}/`, { method: 'DELETE' }, 'Could not delete the feedback.');

// New job alerts
export const fetchJobAlertPrefs = () => call('candidate/job-alerts/', {}, 'Could not load your alert settings.');
export const saveJobAlertPrefs = (prefs) =>
  call('candidate/job-alerts/', { method: 'PUT', body: prefs }, 'Could not save your choice.');

// AI draft of a job post
export const generateJobDraft = (details) => post('recruiter/jobs/ai-draft/', details, 'Could not generate a draft.');

// Candidate search
export const searchCandidates = (params) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== '' && value !== false && value != null),
  );
  return call(`recruiter/candidate-search/?${query}`, {}, 'Could not search candidates.');
};
export const fetchJobSuggestions = (jobId) =>
  call(`recruiter/jobs/${encodeURIComponent(jobId)}/suggestions/`, {}, 'Could not load suggestions.');
export const contactCandidate = (id, payload) =>
  post(`recruiter/candidate-search/${id}/contact/`, payload, 'Could not contact this candidate.');
export const fetchVisibility = () => call('candidate/visibility/');
export const saveVisibility = (visible) =>
  call('candidate/visibility/', { method: 'PUT', body: { visible } }, 'Could not save your choice.');

// ATS score of the candidate's own resume
export const fetchResumeScore = (resumeId, target = {}) => {
  const query = new URLSearchParams();
  if (resumeId) query.set('resume_id', resumeId);
  // A job from the site, or a role the candidate typed, to score the resume against.
  if (target.jobId) query.set('job_id', target.jobId);
  else if (target.role) query.set('role', target.role);
  const text = query.toString();
  return call(`candidate/resumes/score/${text ? `?${text}` : ''}`, {}, 'Could not score your resume.');
};

// Talent pool
export const fetchTalentPool = () => call('recruiter/talent-folders/', {}, 'Could not load your folders.');
export const createTalentFolder = (name) => post('recruiter/talent-folders/', { name }, 'Could not create the folder.');
export const renameTalentFolder = (id, name) =>
  call(`recruiter/talent-folders/${id}/`, { method: 'PATCH', body: { name } }, 'Could not rename the folder.');
export const deleteTalentFolder = (id) =>
  call(`recruiter/talent-folders/${id}/`, { method: 'DELETE' }, 'Could not delete the folder.');
export const saveCandidate = (id, folderId = null) =>
  call(`recruiter/saved-candidates/${id}/`, { method: 'PUT', body: { folder_id: folderId } }, 'Could not save this candidate.');
export const unsaveCandidate = (id) =>
  call(`recruiter/saved-candidates/${id}/`, { method: 'DELETE' }, 'Could not remove this candidate.');

// Saved replies
export const fetchSavedReplies = () => call('recruiter/saved-replies/', {}, 'Could not load your saved replies.');
export const createSavedReply = (title, text) =>
  post('recruiter/saved-replies/', { title, text }, 'Could not save the reply.');
export const updateSavedReply = (id, text) =>
  call(`recruiter/saved-replies/${id}/`, { method: 'PATCH', body: { text } }, 'Could not update the reply.');
export const deleteSavedReply = (id) =>
  call(`recruiter/saved-replies/${id}/`, { method: 'DELETE' }, 'Could not delete the reply.');

// Job templates
export const fetchJobTemplates = () => call('recruiter/job-templates/', {}, 'Could not load templates.');
export const saveJobTemplate = (name, form) =>
  post('recruiter/job-templates/', { name, form }, 'Could not save the template.');
export const deleteJobTemplate = (id) =>
  call(`recruiter/job-templates/${id}/`, { method: 'DELETE' }, 'Could not delete the template.');

// What to add or fix on the candidate's own profile (plain words, no score)
export const fetchProfileTips = () => call('candidate/profile-tips/', {}, 'Could not load your profile tips.');
