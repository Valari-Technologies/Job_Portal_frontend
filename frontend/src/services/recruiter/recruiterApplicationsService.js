import { authenticatedFetch, getAuthenticatedUser } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export function normalizeResumeUrl(url) {
  if (!url) return null;
  const str = String(url).trim();
  if (!str) return null;
  if (str.startsWith('http://') || str.startsWith('https://')) return str;
  if (str.startsWith('/media/')) return `${API_BASE_URL}${str}`;
  if (str.startsWith('media/')) return `${API_BASE_URL}/${str}`;
  if (str.startsWith('resumes/')) return `${API_BASE_URL}/media/${str}`;
  return `${API_BASE_URL}/media/${str.replace(/^\//, '')}`;
}

function formatAppTime(dateStr) {
  if (!dateStr) return 'Recently';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return 'Recently';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return 'Recently';
  }
}

export function getCurrentRecruiterAuth() {
  try {
    const user = getAuthenticatedUser();
    if (!user) return null;
    const email = (user.email || '').toLowerCase().trim();
    const company = (user.company_name || user.employer_profile?.company_name || '').trim();
    return {
      userId: user.id || user.user_id,
      email,
      companyName: company
    };
  } catch {
    return null;
  }
}

function getRecruiterAppsStorageKey() {
  const auth = getCurrentRecruiterAuth();
  if (!auth?.email) return 'tnjobz_recruiter_applications_guest';
  return `tnjobz_recruiter_applications_${auth.email}`;
}

// The server calls it UNDER_REVIEW; older screens said VIEWED.
const normalizeStatus = (status) => (status === 'VIEWED' ? 'UNDER_REVIEW' : status);

export function formatApplicationsResponse(rawApps = [], backendMetrics = null) {
  const auth = getCurrentRecruiterAuth();

  const applications = (rawApps || []).map(app => {
    const cand = app.candidate || {};
    const fullName = cand.full_name || app.candidate_name || 'Candidate';
    const initials = fullName.charAt(0).toUpperCase();

    // 1. Resolve resume URL from all possible properties
    let resolvedResumeUrl = normalizeResumeUrl(
      app.resume_url || 
      app.resume?.file_url || 
      app.resume?.file_path || 
      app.resume?.url || 
      cand.resume_url || 
      null
    );

    // 2. Resolve resume filename
    let resolvedResumeFilename = 
      app.resume_filename || 
      app.resume?.file_name || 
      app.resume?.fileName || 
      cand.resume_filename || 
      null;

    let resolvedResumeId = app.resume_id || app.resume?.id || null;

    // 3. Fallback: cross-reference with candidate applications in local storage
    if (!resolvedResumeUrl) {
      try {
        const candAppsStr = localStorage.getItem('tnjobz_candidate_applications');
        if (candAppsStr) {
          const candApps = JSON.parse(candAppsStr);
          const matched = candApps.find(ca => 
            String(ca.id) === String(app.id) || 
            (String(ca.job_id) === String(app.job_id || app.job?.id) && 
             (ca.candidate?.email === cand.email || (cand.id && String(ca.candidate?.id) === String(cand.id))))
          );
          if (matched) {
            resolvedResumeUrl = normalizeResumeUrl(matched.resume_url || matched.resume?.file_url || matched.resume?.file_path);
            if (matched.resume_filename) resolvedResumeFilename = matched.resume_filename;
            if (matched.resume_id) resolvedResumeId = matched.resume_id;
          }
        }
      } catch { /* browser storage is optional */ }
    }

    // 4. Default filename only if a resume URL actually exists
    if (resolvedResumeUrl && !resolvedResumeFilename) {
      resolvedResumeFilename = 'Candidate_Resume.pdf';
    }

    return {
      id: String(app.id),
      job_id: String(app.job_id || app.job?.id || ''),
      status: normalizeStatus(app.status) || 'APPLIED',
      match_score: app.match_score ?? null,
      match_details: app.match_details || null,
      current_ctc: app.current_ctc || '',
      notice_period: app.notice_period || '',
      screening_answers: app.screening_answers || [],
      screening_summary: app.screening_summary || null,
      offer: app.offer || null,
      feedback_summary: app.feedback_summary || null,
      applied_at: app.applied_at || new Date().toISOString(),
      updated_at: app.updated_at || null,
      applied_time: formatAppTime(app.applied_at),
      candidate_note: app.candidate_note || app.remarks || '',
      application_type: app.application_type || 'PROFILE_RESUME',
      resume_id: resolvedResumeId,
      resume_filename: resolvedResumeFilename,
      resume_url: resolvedResumeUrl,
      recruiter_notes: app.recruiter_notes || [],
      messages: app.messages || [],
      interviews: app.interviews || [],
      job: {
        id: String(app.job?.id || app.job_id || ''),
        title: app.job?.title || app.job_title || 'Job',
        company_name: app.job?.company_name || app.company_name || auth?.companyName || '',
        location: app.job?.location || '',
        work_mode: app.job?.work_mode || '',
        salary: app.job?.salary || ''
      },
      candidate: {
        id: cand.id || '',
        full_name: fullName,
        headline: cand.headline || '',
        email: cand.email || '',
        phone: cand.phone || '',
        location: cand.location || '',
        profile_photo: cand.profile_photo || null,
        profile_completion: cand.profile_completion !== undefined && cand.profile_completion !== null ? cand.profile_completion : 0,
        initials,
        skills: Array.isArray(cand.skills) ? cand.skills : [],
        experiences: Array.isArray(cand.experiences) ? cand.experiences : [],
        education: Array.isArray(cand.education) ? cand.education : []
      }
    };
  });

  // Unique list of jobs for filter dropdown
  const jobMap = new Map();
  applications.forEach(a => {
    const jId = String(a.job?.id || a.job_id || '');
    const jTitle = a.job?.title || a.job_title || '';
    if (jId && jTitle) {
      jobMap.set(jId, jTitle);
    }
  });

  const jobFilters = [
    { id: 'ALL', value: 'ALL', title: 'All Roles', label: 'All Roles' },
    ...Array.from(jobMap.entries()).map(([id, title]) => ({
      id: String(id),
      value: String(id),
      title: String(title),
      label: String(title)
    }))
  ];

  const totalActive = applications.filter(a => a.status !== 'REJECTED' && a.status !== 'WITHDRAWN').length;

  return {
    metrics: {
      total_active: backendMetrics?.total_active !== undefined ? backendMetrics.total_active : totalActive,
      conversion_rate: (backendMetrics?.conversion_rate !== undefined ? `${backendMetrics.conversion_rate}%` : '0%'),
      avg_time_to_hire: backendMetrics?.average_time_to_hire_days ? `${backendMetrics.average_time_to_hire_days}d` : '—'
    },
    applications,
    filters: {
      jobs: jobFilters,
      statuses: [
        { id: 'ALL', value: 'ALL', title: 'All Statuses', label: 'All Statuses' },
        { id: 'APPLIED', value: 'APPLIED', title: 'Applied', label: 'Applied' },
        { id: 'UNDER_REVIEW', value: 'UNDER_REVIEW', title: 'Under Review', label: 'Under Review' },
        { id: 'SHORTLISTED', value: 'SHORTLISTED', title: 'Shortlisted', label: 'Shortlisted' },
        { id: 'INTERVIEW', value: 'INTERVIEW', title: 'Interview', label: 'Interview' },
        { id: 'SELECTED', value: 'SELECTED', title: 'Selected', label: 'Selected' },
        { id: 'ACCEPTED', value: 'ACCEPTED', title: 'Offer Accepted', label: 'Offer Accepted' },
        { id: 'REJECTED', value: 'REJECTED', title: 'Rejected', label: 'Rejected' },
        { id: 'WITHDRAWN', value: 'WITHDRAWN', title: 'Withdrawn', label: 'Withdrawn' }
      ]
    },
    pagination: {
      current_page: 1,
      total_pages: 1,
      total_items: applications.length,
      page_size: 12
    }
  };
}

export function getRecruiterApplicationsData() {
  const storageKey = getRecruiterAppsStorageKey();

  let rawApps;
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored !== null) {
      rawApps = JSON.parse(stored);
    } else {
      rawApps = [];
      try { localStorage.setItem(storageKey, JSON.stringify(rawApps)); } catch { /* browser storage is optional */ }
    }
  } catch {
    rawApps = [];
  }

  return formatApplicationsResponse(rawApps);
}

/**
 * Async fetch applications from Django backend API and sync with recruiter-scoped storage
 */
export async function fetchRecruiterApplicationsFromApi() {
  try {
    const url = `${API_BASE_URL}/accounts/recruiter/applications/`;
    const response = await authenticatedFetch(url);
    if (response.ok) {
      const data = await response.json();
      const storageKey = getRecruiterAppsStorageKey();
      const apps = Array.isArray(data.applications) ? data.applications : (Array.isArray(data) ? data : []);
      try {
        localStorage.setItem(storageKey, JSON.stringify(apps));
      } catch (storageErr) {
        console.warn("Storage quota warning when saving recruiter applications:", storageErr);
      }
      return formatApplicationsResponse(apps, data.metrics);
    }
  } catch (err) {
    console.warn("Backend recruiter applications fetch warning:", err);
  }
  // The server did not answer: say so, so the page can show its error screen.
  return { ...getRecruiterApplicationsData(), loadFailed: true };
}

function updateStoredApplications(ids, change) {
  const storageKey = getRecruiterAppsStorageKey();
  try {
    const apps = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const wanted = new Set(ids.map(String));
    localStorage.setItem(storageKey, JSON.stringify(apps.map(a => (wanted.has(String(a.id)) ? change(a) : a))));
  } catch { /* browser storage is only a cache */ }
}

async function errorMessage(response, fallback) {
  try {
    const body = await response.json();
    return body.detail || fallback;
  } catch {
    return fallback;
  }
}

const APPLICATIONS_URL = `${API_BASE_URL}/accounts/recruiter/applications`;

/**
 * Update application status (Under Review, Shortlisted, Selected, Rejected)
 */
export async function updateApplicationStatusService(applicationId, newStatus) {
  const normStatus = normalizeStatus(newStatus);
  try {
    const response = await authenticatedFetch(`${APPLICATIONS_URL}/${applicationId}/status/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: normStatus })
    });
    if (!response.ok) {
      return { success: false, message: await errorMessage(response, 'Unable to update the status.') };
    }
  } catch {
    return { success: false, message: 'Unable to reach the server. Please try again.' };
  }

  updateStoredApplications([applicationId], a => ({ ...a, status: normStatus }));
  return { success: true, status: normStatus };
}

/**
 * Shortlist or reject several applicants at once
 */
export async function bulkUpdateApplicationStatusService(ids, newStatus) {
  try {
    const response = await authenticatedFetch(`${APPLICATIONS_URL}/bulk-status/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, status: newStatus })
    });
    if (!response.ok) {
      return { success: false, message: await errorMessage(response, 'Unable to update the applicants.') };
    }
    const data = await response.json();
    updateStoredApplications(data.updated_ids, a => ({ ...a, status: newStatus }));
    return { success: true, updatedIds: data.updated_ids, skippedCount: data.skipped_count };
  } catch {
    return { success: false, message: 'Unable to reach the server. Please try again.' };
  }
}

/**
 * Save a private recruiter note. The candidate never sees it.
 */
export async function addRecruiterApplicationNoteService(applicationId, text) {
  try {
    const response = await authenticatedFetch(`${APPLICATIONS_URL}/${applicationId}/notes/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    if (!response.ok) {
      return { success: false, message: await errorMessage(response, 'Unable to save the note.') };
    }
    const note = await response.json();
    updateStoredApplications([applicationId], a => ({ ...a, recruiter_notes: [...(a.recruiter_notes || []), note] }));
    return { success: true, note };
  } catch {
    return { success: false, message: 'Unable to reach the server. Please try again.' };
  }
}

/**
 * Download applicants as an Excel file
 */
export async function exportRecruiterApplicationsService({ status = 'ALL', jobId = 'ALL', ids = [] } = {}) {
  const params = new URLSearchParams();
  if (status !== 'ALL') params.set('status', status);
  if (jobId !== 'ALL') params.set('job_id', jobId);
  if (ids.length) params.set('ids', ids.join(','));

  try {
    const response = await authenticatedFetch(`${APPLICATIONS_URL}/export/?${params}`);
    if (!response.ok) {
      return { success: false, message: await errorMessage(response, 'Unable to export applicants.') };
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await response.blob());
    link.download = `applicants_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return { success: true };
  } catch {
    return { success: false, message: 'Unable to reach the server. Please try again.' };
  }
}

/**
 * Schedule an interview for an application
 */
export async function scheduleRecruiterInterviewService(applicationId, payload) {
  const storageKey = getRecruiterAppsStorageKey();
  const newInterview = {
    id: `int_${Date.now()}`,
    ...payload,
    status: 'SCHEDULED',
    created_at: new Date().toISOString()
  };

  // 1. Update Recruiter storage
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const apps = JSON.parse(stored);
      const appIdx = apps.findIndex(a => String(a.id) === String(applicationId));
      if (appIdx !== -1) {
        apps[appIdx].status = 'INTERVIEW';
        apps[appIdx].interviews = apps[appIdx].interviews || [];
        apps[appIdx].interviews.unshift(newInterview);
        localStorage.setItem(storageKey, JSON.stringify(apps));
      }
    }
  } catch (err) {
    console.warn("Local interview schedule error:", err);
  }
  // 2. Sync to candidate storage
  try {
    const auth = getCurrentRecruiterAuth();
    const candAppsStr = localStorage.getItem('tnjobz_candidate_applications');
    if (candAppsStr) {
      let candApps = JSON.parse(candAppsStr);
      candApps = candApps.map(a => {
        if (String(a.id) === String(applicationId) || (a.job_id && String(a.job_id) === String(applicationId))) {
          return {
            ...a,
            status: 'INTERVIEW',
            interview: {
              status: 'SCHEDULED',
              round_title: payload.round_title || 'Technical Interview',
              scheduled_at: `${payload.scheduled_date} at ${payload.scheduled_time}`,
              scheduled_date: payload.scheduled_date,
              scheduled_time: payload.scheduled_time,
              meeting_link: payload.meeting_link || '',
              location: payload.location || ''
            }
          };
        }
        return a;
      });
      localStorage.setItem('tnjobz_candidate_applications', JSON.stringify(candApps));
    }

    const candIntsStr = localStorage.getItem('tnjobz_candidate_interviews');
    let candInts = candIntsStr ? JSON.parse(candIntsStr) : [];
    const intRecord = {
      id: newInterview.id,
      application: applicationId,
      job_title: payload.job_title || 'Position',
      company_name: auth?.companyName || 'Employer',
      scheduled_date: payload.scheduled_date,
      scheduled_time: payload.scheduled_time,
      interview_type: payload.interview_type || 'ONLINE',
      meeting_link: payload.meeting_link || '',
      location: payload.location || '',
      notes: payload.notes || '',
      status: 'SCHEDULED'
    };
    candInts = [intRecord, ...candInts.filter(i => String(i.id) !== String(newInterview.id) && String(i.application) !== String(applicationId))];
    localStorage.setItem('tnjobz_candidate_interviews', JSON.stringify(candInts));
  } catch (candErr) {
    console.warn("Candidate interview schedule sync warning:", candErr);
  }

  // 3. Sync to Recruiter Interview Schedule storage so /recruiter/interviews immediately shows it
  try {
    const email = (getAuthenticatedUser()?.email || '').toLowerCase().trim();
    const recIntsKey = email ? `statejobz_recruiter_interviews_${email}` : 'statejobz_recruiter_interviews_default';
    const recStored = localStorage.getItem(recIntsKey);
    let recList = recStored ? JSON.parse(recStored) : [];

    const storedApps = localStorage.getItem(storageKey);
    const parsedApps = storedApps ? JSON.parse(storedApps) : [];
    const targetApp = parsedApps.find(a => String(a.id) === String(applicationId));

    const candName = targetApp?.candidate?.full_name || payload.candidate_name || 'Candidate';
    const jTitle = targetApp?.job?.title || payload.job_title || 'Position';

    const normalizedRecInterview = {
      id: newInterview.id,
      application_id: String(applicationId),
      candidate: targetApp?.candidate || { full_name: candName },
      candidateName: candName,
      job: targetApp?.job || { title: jTitle },
      jobTitle: jTitle,
      scheduled_by: { full_name: 'You' },
      interview_type: payload.interview_type || 'ONLINE',
      scheduled_date: payload.scheduled_date,
      scheduled_time: payload.scheduled_time || '10:00 AM',
      meeting_link: payload.meeting_link || '',
      location: payload.location || '',
      phone_number: payload.phone_number || targetApp?.candidate?.phone || '',
      notes: payload.notes || '',
      status: 'SCHEDULED',
      result: 'PENDING',
      created_at: new Date().toISOString()
    };

    recList = [normalizedRecInterview, ...recList.filter(i => String(i.id) !== String(newInterview.id) && String(i.application_id) !== String(applicationId))];
    localStorage.setItem(recIntsKey, JSON.stringify(recList));
  } catch (recErr) {
    console.warn("Recruiter interview storage sync notice:", recErr);
  }

  // 4. Call backend API FIRST-class check (prevent duplicates & get real DB interview record)
  try {
    const url = `${API_BASE_URL}/accounts/recruiter/applications/${applicationId}/interview/`;
    const response = await authenticatedFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interview_type: payload.interview_type || 'ONLINE',
        scheduled_date: payload.scheduled_date,
        scheduled_time: payload.scheduled_time || '10:00:00',
        meeting_link: payload.meeting_link || '',
        location: payload.location || '',
        phone_number: payload.phone_number || '',
        round_title: payload.round_title || '',
        notes: payload.notes || ''
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Rollback local placeholder so duplicate never appears in /recruiter/interviews
      try {
        const email = (getAuthenticatedUser()?.email || '').toLowerCase().trim();
        const recIntsKey = email ? `statejobz_recruiter_interviews_${email}` : 'statejobz_recruiter_interviews_default';
        const recStored = localStorage.getItem(recIntsKey);
        if (recStored) {
          const recList = JSON.parse(recStored).filter(i => String(i.id) !== String(newInterview.id));
          localStorage.setItem(recIntsKey, JSON.stringify(recList));
        }
      } catch { /* browser storage is optional */ }
      return {
        success: false,
        message: data?.detail || 'Failed to schedule interview.'
      };
    }

    if (data?.interview) {
      try {
        const email = (getAuthenticatedUser()?.email || '').toLowerCase().trim();
        const recIntsKey = email ? `statejobz_recruiter_interviews_${email}` : 'statejobz_recruiter_interviews_default';
        const recStored = localStorage.getItem(recIntsKey);
        const recList = recStored ? JSON.parse(recStored) : [];
        const updatedList = recList.map(i =>
          String(i.id) === String(newInterview.id)
            ? { ...i, ...data.interview, id: String(data.interview.id) }
            : i
        );
        localStorage.setItem(recIntsKey, JSON.stringify(updatedList));
      } catch { /* browser storage is optional */ }
    }
  } catch (backendErr) {
    console.warn("Backend interview schedule notice:", backendErr);
  }

  return { success: true, interview: newInterview };
}

/**
 * Send an application-linked message (PRD Section 25)
 */
export async function sendRecruiterApplicationMessageService(applicationId, messageText) {
  const storageKey = getRecruiterAppsStorageKey();
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const apps = JSON.parse(stored);
      const appIdx = apps.findIndex(a => String(a.id) === String(applicationId));
      if (appIdx !== -1) {
        apps[appIdx].messages = apps[appIdx].messages || [];
        apps[appIdx].messages.push({
          id: `msg_${Date.now()}`,
          sender: 'HR Recruiter',
          message: messageText,
          created_at: new Date().toISOString()
        });
        localStorage.setItem(storageKey, JSON.stringify(apps));
      }
    }
  } catch (err) {
    console.warn("Local storage message error:", err);
  }

  try {
    const url = `${API_BASE_URL}/accounts/recruiter/applications/${applicationId}/message/`;
    await authenticatedFetch(url, {
      method: 'POST',
      body: JSON.stringify({ message: messageText })
    });
  } catch (err) {
    console.warn("Backend message send error:", err);
  }

  return { success: true };
}
