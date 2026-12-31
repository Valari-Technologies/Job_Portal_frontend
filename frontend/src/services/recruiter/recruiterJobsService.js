import { authenticatedFetch, getAuthenticatedUser } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export function getAuthenticatedRecruiterInfo() {
  try {
    const user = getAuthenticatedUser();
    if (!user) return null;
    const email = (user.email || '').toLowerCase().trim();
    const company = (user.company_name || user.employer_profile?.company_name || '').trim();
    return {
      userId: user.id || user.user_id || null,
      email,
      companyName: company,
      fullName: user.full_name || user.name || 'Recruiter',
      logo: user.company_logo || user.profile_picture || null,
      location: user.company_address || user.location || ''
    };
  } catch {
    return null;
  }
}

function getRecruiterJobsStorageKey(auth) {
  if (!auth?.email) return 'tnjobz_recruiter_jobs_guest';
  return `tnjobz_recruiter_jobs_${auth.email}`;
}

function getRecruiterCompanyLogo() {
  const auth = getAuthenticatedRecruiterInfo();
  return auth?.logo || null;
}

// A job saved only in this browser (the server never got it) has a temporary id.
export function isLocalOnlyJob(job) {
  return String(job?.id ?? '').startsWith('job_');
}

function writeJobsEverywhere(jobs) {
  const auth = getAuthenticatedRecruiterInfo();
  localStorage.setItem(getRecruiterJobsStorageKey(auth), JSON.stringify(jobs));
}

// Delete a browser-only draft from this device.
export function removeLocalRecruiterJob(jobId) {
  const keep = (list) => list.filter(j => String(j.id) !== String(jobId));
  writeJobsEverywhere(keep(getRecruiterJobsData().jobs || []));
  try {
    const globalJobs = JSON.parse(localStorage.getItem('tnjobz_recruiter_jobs') || '[]');
    localStorage.setItem('tnjobz_recruiter_jobs', JSON.stringify(keep(globalJobs)));
  } catch { /* the shared list is only a copy */ }
  return { success: true };
}

// Send a browser-only draft to the server again.
export async function retryLocalRecruiterJob(job) {
  const retry = job?._retry;
  if (!retry?.payload) {
    return { success: false, message: 'This draft was saved before it could be sent again. Delete it and create the job again.' };
  }
  const res = await createJobDraftService(retry.payload, { isDraft: retry.isDraft !== false });
  if (!res.success) return res;
  if (isLocalOnlyJob(res.job)) {
    removeLocalRecruiterJob(res.job.id); // the new attempt failed too, so keep only the first copy
    return { success: false, message: 'Could not reach the server. Your draft is still saved on this device, so you can try again.' };
  }
  removeLocalRecruiterJob(job.id);
  return { success: true };
}

export function getRecruiterJobsData() {
  try {
    const auth = getAuthenticatedRecruiterInfo();
    const storageKey = getRecruiterJobsStorageKey(auth);
    const stored = localStorage.getItem(storageKey);
    const logoUrl = getRecruiterCompanyLogo();

    let jobs;
    if (stored !== null) {
      jobs = JSON.parse(stored);
    } else {
      jobs = [];
    }

    // Strict multi-tenant isolation: enforce that jobs strictly match the current recruiter's company
    if (auth?.companyName) {
      const myCompany = auth.companyName.toLowerCase().trim();
      jobs = jobs.filter(j => {
        const jComp = (j.company_name || j.employer_name || j.employer?.company_name || '').toLowerCase().trim();
        return jComp === myCompany;
      });
    }

    if (logoUrl) {
      jobs = jobs.map(j => ({
        ...j,
        company_logo: j.company_logo || logoUrl,
        employer: {
          ...(j.employer || {}),
          company_logo: j.employer?.company_logo || logoUrl,
          profile_photo: j.employer?.profile_photo || logoUrl
        }
      }));
    }

    const activeJobs = jobs.filter(j => !isLocalOnlyJob(j) && (j.status === 'PUBLISHED' || j.status === 'Published')).length;

    return {
      metrics: {
        active_jobs: activeJobs,
        total_applications: jobs.reduce((sum, j) => sum + (j.applicationsCount || 0), 0),
        interviews_scheduled: 0
      },
      jobs,
      pagination: {
        current_page: 1,
        total_pages: 1,
        total_items: jobs.length,
        page_size: 10
      }
    };
  } catch {
    return {
      metrics: { active_jobs: 0, total_applications: 0, interviews_scheduled: 0 },
      jobs: [],
      pagination: { current_page: 1, total_pages: 1, total_items: 0, page_size: 10 }
    };
  }
}

export async function fetchRecruiterJobsFromApi() {
  try {
    const res = await authenticatedFetch(`${API_BASE_URL}/accounts/recruiter/jobs/`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        const auth = getAuthenticatedRecruiterInfo();
        const storageKey = getRecruiterJobsStorageKey(auth);
        const localData = getRecruiterJobsData();
        const localDrafts = (localData.jobs || []).filter(j => String(j.id).startsWith('job_'));
        const merged = [...data, ...localDrafts];
        localStorage.setItem(storageKey, JSON.stringify(merged));
        return getRecruiterJobsData();
      }
    }
  } catch (err) {
    console.warn("fetchRecruiterJobsFromApi error:", err);
  }
  // The server did not answer: say so, so the page can show its error screen.
  return { ...getRecruiterJobsData(), loadFailed: true };
}

export async function createJobDraftService(jobPayload, options = {}) {
  const isDraft = Boolean(options?.isDraft);
  try {
    const auth = getAuthenticatedRecruiterInfo();
    const existingData = getRecruiterJobsData();
    const existingJobs = existingData.jobs || [];
    const locationStr = [jobPayload?.locality, jobPayload?.city, jobPayload?.district, jobPayload?.state].filter(Boolean).join(', ') || jobPayload?.location || auth?.location || '';
    const logoUrl = getRecruiterCompanyLogo() || jobPayload?.company_logo;
    const companyName = auth?.companyName || jobPayload?.companyName || 'My Company';

    const minExp = jobPayload?.minExperience ?? '';
    const maxExp = jobPayload?.maxExperience ?? '';
    const minSal = jobPayload?.minSalary ?? '';
    const maxSal = jobPayload?.maxSalary ?? '';
    const deadLineStr = jobPayload?.deadline || '';
    
    let responsibilitiesArr = [];
    if (Array.isArray(jobPayload?.responsibilities)) {
      responsibilitiesArr = jobPayload.responsibilities.map(r => String(r || '').trim()).filter(Boolean);
    } else if (typeof jobPayload?.responsibilities === 'string' && jobPayload.responsibilities.trim()) {
      responsibilitiesArr = jobPayload.responsibilities.split('\n').map(r => r.replace(/^[•\-\*\s]+/, '').trim()).filter(Boolean);
    }

    const responsibilitiesText = responsibilitiesArr.map(r => `• ${r}`).join('\n');

    const rawAppType = String(jobPayload?.applicationType || '').toUpperCase();
    const appTypeToSend = (rawAppType.includes('SIMPLE') || rawAppType.includes('LOCAL')) ? 'SIMPLE_LOCAL' : 'PROFILE_RESUME';

    const newJob = {
      id: `job_${Date.now()}`,
      title: jobPayload?.title?.trim() || '',
      company_name: companyName,
      employer_name: companyName,
      company_logo: logoUrl || null,
      employer: {
        company_name: companyName,
        contact_name: auth?.fullName || '',
        email: auth?.email || '',
        company_logo: logoUrl || null,
        profile_photo: logoUrl || null,
        verification_status: 'APPROVED',
        account_status: 'ACTIVE',
        trust_level: 'VERIFIED'
      },
      category: jobPayload?.category || jobPayload?.department || '',
      industry: jobPayload?.industry || '',
      workMode: jobPayload?.workMode || 'On-site',
      location: locationStr,
      employmentType: jobPayload?.employmentType || 'Full-time',
      applicationType: appTypeToSend,
      application_type: appTypeToSend,
      minExperience: minExp,
      maxExperience: maxExp,
      experience_min: minExp,
      experience_max: maxExp,
      experience_required: minExp,
      minSalary: minSal,
      maxSalary: maxSal,
      salary_min: minSal,
      salary_max: maxSal,
      salary_period: jobPayload?.salaryType === 'PER_YEAR' ? 'year' : 'month',
      description: jobPayload?.description || '',
      responsibilities: responsibilitiesText,
      responsibilitiesList: responsibilitiesArr,
      skills: Array.isArray(jobPayload?.skills) ? jobPayload.skills : [],
      status: isDraft ? 'DRAFT' : 'PENDING_REVIEW',
      status_label: isDraft ? 'Draft' : 'Pending Review',
      applicationsCount: 0,
      posted_date: new Date().toISOString().split('T')[0],
      deadline: deadLineStr,
      application_deadline: deadLineStr,
      createdAt: new Date().toISOString().split('T')[0],
      created_at: new Date().toISOString()
    };

    // Sync to backend API asynchronously
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/accounts/recruiter/jobs/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newJob.title,
          description: newJob.description,
          industry: jobPayload?.industry || '',
          department: jobPayload?.department || '',
          category: newJob.category,
          workMode: newJob.workMode,
          employmentType: newJob.employmentType,
          state: jobPayload?.state || '',
          district: jobPayload?.district || '',
          city: jobPayload?.city || '',
          locality: jobPayload?.locality || '',
          location: locationStr,
          minExperience: newJob.minExperience,
          maxExperience: newJob.maxExperience,
          numberOfOpenings: jobPayload?.numberOfOpenings || '1',
          applicationType: appTypeToSend,
          application_type: appTypeToSend,
          minSalary: newJob.minSalary,
          maxSalary: newJob.maxSalary,
          salary_period: newJob.salary_period,
          currency: jobPayload?.currency || 'INR',
          hideSalary: !!jobPayload?.hideSalary,
          education: jobPayload?.education || '',
          degree: jobPayload?.degree || '',
          benefits: jobPayload?.benefits || [],
          deadline: newJob.deadline,
          responsibilities: responsibilitiesArr,
          skills: newJob.skills,
          screeningQuestions: jobPayload?.screeningQuestions || [],
          ...(isDraft ? { status: 'DRAFT' } : {})
        })
      });
      if (res && res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data && data.id) {
          newJob.id = String(data.id);
        }
        // New employers' jobs wait for approval; the success screen says which happened.
        newJob.serverStatus = data?.status || '';
      } else if (!isDraft) {
        const data = await res?.json().catch(() => ({}));
        return { success: false, message: data?.detail || 'The server could not publish this job.' };
      }
    } catch (e) {
      console.warn("Backend job sync notice:", e);
      if (!isDraft) {
        return { success: false, message: 'Network error. The job was not published.' };
      }
    }

    // Keep what is needed to send it again if the server did not get it.
    if (isLocalOnlyJob(newJob)) newJob._retry = { payload: jobPayload, isDraft };

    const storageKey = getRecruiterJobsStorageKey(auth);
    const updatedJobs = [newJob, ...existingJobs.filter(j => String(j.id) !== String(newJob.id))];
    localStorage.setItem(storageKey, JSON.stringify(updatedJobs));

    // Also sync to global tnjobz_recruiter_jobs so Super Admin moderation review queue immediately detects it
    try {
      const globalStr = localStorage.getItem('tnjobz_recruiter_jobs');
      const globalJobs = globalStr ? JSON.parse(globalStr) : [];
      const updatedGlobal = [newJob, ...globalJobs.filter(j => String(j.id) !== String(newJob.id))];
      localStorage.setItem('tnjobz_recruiter_jobs', JSON.stringify(updatedGlobal));
    } catch {}

    return { success: true, job: newJob };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

async function callJobApi(path, options, fallback) {
  try {
    const res = await authenticatedFetch(`${API_BASE_URL}/accounts/${path}`, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { success: false, message: data.detail || fallback };
    return { success: true, data };
  } catch (err) {
    console.warn("Job request failed:", err);
    return { success: false, message: 'Network error. Please try again.' };
  }
}

export function getRecruiterJobForEdit(jobId) {
  return callJobApi(`recruiter/jobs/${jobId}/`, {}, 'Could not load this job.');
}

export function updateRecruiterJob(jobId, form) {
  return callJobApi(`recruiter/jobs/${jobId}/`, { method: 'PATCH', body: JSON.stringify(form) }, 'Could not save the job.');
}

export function closeRecruiterJob(jobId) {
  return callJobApi(`recruiter/jobs/${jobId}/close/`, { method: 'POST' }, 'Could not close the job.');
}

// How many waiting applicants closing this job would inform.
export function getRecruiterJobCloseImpact(jobId) {
  return callJobApi(`recruiter/jobs/${jobId}/close/`, {}, 'Could not check this job.');
}

export function submitRecruiterJob(jobId) {
  return callJobApi(`employer/jobs/${jobId}/submit/`, { method: 'POST' }, 'Could not submit the job.');
}
