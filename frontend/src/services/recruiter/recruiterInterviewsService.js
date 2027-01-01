import { authenticatedFetch, getAuthenticatedUser } from '../auth/adminAuthService';
import { getRecruiterApplicationsData, updateApplicationStatusService } from './recruiterApplicationsService';

const STORAGE_KEY_PREFIX = 'statejobz_recruiter_interviews';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export function getRecruiterInterviewsStorageKey() {
  try {
    const user = getAuthenticatedUser();
    const email = (user?.email || '').toLowerCase().trim();
    return email ? `${STORAGE_KEY_PREFIX}_${email}` : `${STORAGE_KEY_PREFIX}_default`;
  } catch {
    return `${STORAGE_KEY_PREFIX}_default`;
  }
}

export function parseInterviewDateTime(scheduledDate, scheduledTime) {
  if (!scheduledDate) return null;
  const d = String(scheduledDate).trim();
  const t = String(scheduledTime || '').trim();

  if (d.includes('T') && !t) {
    const res = new Date(d);
    if (!isNaN(res.getTime())) return res;
  }

  let hours = 10;
  let minutes = 0;
  if (t) {
    const m = t.match(/(\d+):(\d+)\s*(AM|PM)?/i);
    if (m) {
      hours = parseInt(m[1], 10);
      minutes = parseInt(m[2], 10);
      const ampm = m[3] ? m[3].toUpperCase() : null;
      if (ampm === 'PM' && hours < 12) hours += 12;
      if (ampm === 'AM' && hours === 12) hours = 0;
    }
  }

  const parts = d.split('-');
  if (parts.length === 3) {
    const dt = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), hours, minutes);
    if (!isNaN(dt.getTime())) return dt;
  }

  const fallback = new Date(`${d} ${t}`);
  if (!isNaN(fallback.getTime())) return fallback;
  return null;
}

export function checkIsInterviewPast(scheduledDate, scheduledTime, bufferMinutes = 60) {
  if (!scheduledDate) return false;
  const parsed = parseInterviewDateTime(scheduledDate, scheduledTime);
  if (parsed) {
    return (Date.now() - parsed.getTime()) > (bufferMinutes * 60 * 1000);
  }
  try {
    const dateOnly = new Date(scheduledDate);
    if (!isNaN(dateOnly.getTime())) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      dateOnly.setHours(0, 0, 0, 0);
      return dateOnly < today;
    }
  } catch {}
  return false;
}

export function getRecruiterInterviewsData() {
  const storageKey = getRecruiterInterviewsStorageKey();
  let list = [];
  try {
    const stored = localStorage.getItem(storageKey);
    list = stored ? JSON.parse(stored) : [];
  } catch {
    list = [];
  }

  // Also collect scheduled interviews from recruiter applications
  const appsData = getRecruiterApplicationsData();
  const allApplications = appsData?.applications || [];

  allApplications.forEach(app => {
    const appInterviews = Array.isArray(app.interviews) && app.interviews.length > 0
      ? app.interviews
      : (app.interview ? [app.interview] : []);

    appInterviews.forEach(inv => {
      if (String(inv.status || '').toUpperCase() === 'CANCELLED') return;
      const invId = String(inv.id || `app_${app.id}_int`);
      const exists = list.some(i => String(i.id) === invId || (i.application_id && String(i.application_id) === String(app.id)));
      if (!exists) {
        list.push({
          id: invId,
          application_id: String(app.id),
          candidate: app.candidate || {},
          candidateName: app.candidate?.full_name || 'Candidate',
          job: app.job || {},
          jobTitle: app.job?.title || 'Role',
          scheduled_by: { full_name: 'You' },
          interview_type: inv.interview_type || inv.interviewType || 'ONLINE',
          scheduled_date: inv.scheduled_date || inv.scheduledDate || new Date().toISOString().split('T')[0],
          scheduled_time: inv.scheduled_time || inv.scheduledTime || '10:00 AM',
          location: inv.location || '',
          meeting_link: inv.meeting_link || inv.meetingLink || '',
          phone_number: inv.phone_number || app.candidate?.phone || '',
          round_title: inv.round_title || '',
          notes: inv.notes || '',
          internal_notes: inv.internal_notes || '',
          reschedule_request: inv.reschedule_request || '',
          status: inv.status || 'SCHEDULED',
          result: inv.result || 'PENDING',
          created_at: inv.created_at || new Date().toISOString()
        });
      }
    });
  });

  // Ensure each interview in list has proper candidate and job objects for RecruiterInterviewCard & DetailsModal
  list = list.map(item => {
    const candName = item.candidate?.full_name || item.candidateName || 'Candidate';
    const jTitle = item.job?.title || item.jobTitle || 'Role';
    const rawStatus = String(item.status || 'SCHEDULED').toUpperCase();
    const isPast = rawStatus === 'COMPLETED' || checkIsInterviewPast(item.scheduled_date, item.scheduled_time);
    const effectiveStatus = isPast && rawStatus !== 'CANCELLED' ? 'COMPLETED' : rawStatus;

    return {
      ...item,
      candidate: item.candidate && item.candidate.full_name ? item.candidate : { full_name: candName },
      candidateName: candName,
      job: item.job && item.job.title ? item.job : { title: jTitle },
      jobTitle: jTitle,
      scheduled_by: item.scheduled_by || { full_name: 'You' },
      status: effectiveStatus,
      isPast
    };
  });

  const upcoming = list.filter(i => !i.isPast && i.status !== 'COMPLETED' && i.status !== 'CANCELLED').length;
  const completed = list.filter(i => i.isPast || i.status === 'COMPLETED').length;
  const rescheduled = list.filter(i => !i.isPast && i.status === 'RESCHEDULED').length;

  // Eligible applications: Applications that are SHORTLISTED (or in INTERVIEW stage for additional rounds)
  const eligibleApplications = allApplications.filter(app => {
    const st = String(app.status || '').toUpperCase();
    return st === 'SHORTLISTED' || st === 'INTERVIEW';
  });

  return {
    summary: {
      completed,
      upcoming,
      rescheduled
    },
    interviews: list,
    eligibleApplications,
    pagination: {
      current_page: 1,
      total_pages: 1,
      total_items: list.length,
      page_size: 10
    }
  };
}

export async function fetchRecruiterInterviewsFromApi() {
  const storageKey = getRecruiterInterviewsStorageKey();
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/recruiter/interviews/`);
    if (response.ok) {
      const apiInterviews = await response.json();
      if (Array.isArray(apiInterviews)) {
        localStorage.setItem(storageKey, JSON.stringify(apiInterviews));
        return getRecruiterInterviewsData();
      }
    }
  } catch (err) {
    console.warn("Backend recruiter interviews fetch warning:", err);
  }
  // The server did not answer: say so, so the page can show its error screen.
  return { ...getRecruiterInterviewsData(), loadFailed: true };
}

export async function scheduleInterviewService(payload) {
  if (!payload?.application_id) {
    return { success: false, message: 'Please select a candidate application.' };
  }

  const storageKey = getRecruiterInterviewsStorageKey();
  const appsData = getRecruiterApplicationsData();
  const allApplications = appsData?.applications || [];
  const targetApp = allApplications.find(a => String(a.id) === String(payload.application_id));

  const candName = payload.candidate_name || payload.candidateName || targetApp?.candidate?.full_name || 'Candidate';
  const jTitle = payload.job_title || payload.jobTitle || targetApp?.job?.title || 'Position';

  const requestBody = {
    interview_type: payload.interview_type || payload.interviewType || 'ONLINE',
    scheduled_date: payload.scheduled_date || payload.scheduledDate || new Date().toISOString().split('T')[0],
    scheduled_time: payload.scheduled_time || payload.scheduledTime || '10:00 AM',
    meeting_link: payload.meeting_link || payload.meetingLink || '',
    location: payload.location || '',
    phone_number: payload.phone_number || targetApp?.candidate?.phone || '',
    notes: payload.notes || '',
    internal_notes: payload.internal_notes || ''
  };

  try {
    const url = `${API_BASE_URL}/accounts/recruiter/applications/${payload.application_id}/interview/`;
    const response = await authenticatedFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    });

    const resData = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        message: resData.detail || resData.message || 'Unable to schedule interview.'
      };
    }

    const backendInterview = resData.interview || {};
    const newInterview = {
      id: String(backendInterview.id || resData.interview_id || `int_${Date.now()}`),
      application_id: String(payload.application_id),
      candidate: targetApp?.candidate || { full_name: candName },
      candidateName: candName,
      job: targetApp?.job || { title: jTitle },
      jobTitle: jTitle,
      scheduled_by: backendInterview.scheduled_by || { full_name: 'You' },
      interview_type: backendInterview.interview_type || requestBody.interview_type,
      scheduled_date: backendInterview.scheduled_date || requestBody.scheduled_date,
      scheduled_time: backendInterview.scheduled_time || requestBody.scheduled_time,
      location: backendInterview.location ?? requestBody.location,
      meeting_link: backendInterview.meeting_link ?? requestBody.meeting_link,
      phone_number: backendInterview.phone_number ?? requestBody.phone_number,
      notes: backendInterview.notes ?? requestBody.notes,
      internal_notes: backendInterview.internal_notes ?? requestBody.internal_notes,
      status: backendInterview.status || 'SCHEDULED',
      result: backendInterview.result || 'PENDING',
      created_at: backendInterview.created_at || new Date().toISOString()
    };

    try {
      const stored = localStorage.getItem(storageKey);
      const list = stored ? JSON.parse(stored) : [];
      const filteredList = Array.isArray(list) ? list.filter(i => String(i.id) !== String(newInterview.id)) : [];
      filteredList.unshift(newInterview);
      localStorage.setItem(storageKey, JSON.stringify(filteredList));
    } catch {}

    return {
      success: true,
      interview_id: newInterview.id,
      interview: newInterview
    };
  } catch (err) {
    console.error("Failed to schedule interview:", err);
    return {
      success: false,
      message: 'Network error while scheduling interview. Please try again.'
    };
  }
}

export async function updateInterviewStatusService(interviewId, status, result, internalNotes) {
  const storageKey = getRecruiterInterviewsStorageKey();
  const effectiveResult = status === 'CANCELLED' ? 'PENDING' : result;
  try {
    let targetAppId = null;
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const list = JSON.parse(stored);
      const idx = list.findIndex(i => String(i.id) === String(interviewId));
      if (idx !== -1) {
        list[idx].status = status;
        if (effectiveResult) list[idx].result = effectiveResult;
        if (internalNotes !== undefined) list[idx].internal_notes = internalNotes;
        targetAppId = list[idx].application_id;
        localStorage.setItem(storageKey, JSON.stringify(list));
      }
    }

    // Persist to live backend endpoint
    try {
      const url = `${API_BASE_URL}/accounts/recruiter/interviews/${interviewId}/`;
      const response = await authenticatedFetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          result: effectiveResult || 'PENDING',
          internal_notes: internalNotes
        })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        await fetchRecruiterInterviewsFromApi();
        return { success: false, message: data.detail || 'Could not update the interview.' };
      }
    } catch (beErr) {
      console.warn("Backend interview update warning:", beErr);
      return { success: false, message: 'Network error while updating the interview.' };
    }

    // Sync local application stage:
    // - Cancelled interview reverts candidate back to SHORTLISTED (never REJECTED)
    // - Completed interview with SELECTED/REJECTED updates application stage accordingly
    if (targetAppId) {
      try {
        if (status === 'CANCELLED') {
          await updateApplicationStatusService(targetAppId, 'SHORTLISTED');
        } else if (status === 'COMPLETED' && (effectiveResult === 'SELECTED' || effectiveResult === 'REJECTED')) {
          await updateApplicationStatusService(targetAppId, effectiveResult);
        }
      } catch (appErr) {
        console.warn("Could not update app stage for interview result:", appErr);
      }
    }

    await fetchRecruiterInterviewsFromApi();
  } catch (err) {
    console.warn("updateInterviewStatusService error:", err);
  }
  return { success: true };
}

export async function bulkUpdateInterviewsService({ interviewIds = [], action, scheduledDate, scheduledTime }) {
  if (!Array.isArray(interviewIds) || interviewIds.length === 0) {
    return { success: false, message: 'No interviews selected.' };
  }
  try {
    const url = `${API_BASE_URL}/accounts/recruiter/interviews/bulk-action/`;
    const response = await authenticatedFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interview_ids: interviewIds,
        action,
        scheduled_date: scheduledDate || undefined,
        scheduled_time: scheduledTime || undefined
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || 'Failed to update selected interviews.' };
    }
    await fetchRecruiterInterviewsFromApi();
    return { success: true, data };
  } catch (err) {
    console.warn("bulkUpdateInterviewsService error:", err);
    return { success: false, message: 'Network error while updating interviews.' };
  }
}

/**
 * Adds or changes the meeting link of one interview.
 * Returns { success, meetingLink } or { success: false, message }.
 */
export async function updateInterviewLinkService(interviewId, meetingLink) {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/recruiter/interviews/${interviewId}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meeting_link: String(meetingLink || '').trim() }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, message: data.detail || 'Could not save the meeting link.' };
    }
    await fetchRecruiterInterviewsFromApi();
    return { success: true, meetingLink: data.meeting_link || '' };
  } catch (err) {
    console.warn('updateInterviewLinkService error:', err);
    return { success: false, message: 'Network error while saving the meeting link.' };
  }
}
