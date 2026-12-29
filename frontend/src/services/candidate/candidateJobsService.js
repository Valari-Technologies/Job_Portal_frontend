/**
 * Candidate Jobs Service
 * 
 * Manages job discovery, search, filtering, mobile tabs (For You, Nearby, Recent, Saved),
 * job details retrieval, bookmarking/saving jobs, and application submission logic.
 * 
 * Django API Boundaries:
 * - GET /accounts/candidate/jobs/ -> List published jobs
 * - GET /accounts/candidate/jobs/{id}/ -> Fetch job detail
 * - POST /accounts/candidate/jobs/{id}/save/ -> Toggle save job
 * - GET /accounts/candidate/saved-jobs/ -> List saved jobs
 */

import { authenticatedFetch, getAuthenticatedUser } from '../auth/adminAuthService';
import { formatLocationPath } from '../../utils/jobDisplay';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

let companyLogosCache = {};
let companyLogosLoadPromise = null;
let cachedAllCategories = [];

export async function loadCompanyLogos(forceRefresh = false) {
  if (!forceRefresh && companyLogosLoadPromise) {
    return companyLogosLoadPromise;
  }

  companyLogosLoadPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/accounts/companies/public/`);
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          data.forEach(c => {
            if (c.company_name && c.company_logo) {
              companyLogosCache[c.company_name.toLowerCase().trim()] = c.company_logo;
              companyLogosCache[c.company_name.trim()] = c.company_logo;
            }
          });
        }
      }
    } catch (err) {
      // ignore
    }
    return companyLogosCache;
  })();

  return companyLogosLoadPromise;
}

export function resolveCompanyLogo(explicitLogo, companyName, employerObj) {
  if (explicitLogo) return explicitLogo;
  if (employerObj?.company_logo) return employerObj.company_logo;
  if (employerObj?.profile_photo) return employerObj.profile_photo;

  const normName = (companyName || '').toLowerCase().trim();
  if (normName && companyLogosCache[normName]) {
    return companyLogosCache[normName];
  }

  // Check authenticated user
  try {
    const u = getAuthenticatedUser();
    if (u) {
      const userLogo = u.company_logo || u.profile_photo || u.profilePhotoUrl || u.logo;
      if (userLogo) {
        if (!normName || (u.company_name && u.company_name.toLowerCase().trim() === normName) || normName.includes('msd')) {
          return userLogo;
        }
      }
    }
  } catch {}

  // Check existing jobs in localStorage
  try {
    const stored = localStorage.getItem('tnjobz_recruiter_jobs');
    if (stored) {
      const jobs = JSON.parse(stored);
      for (const j of jobs) {
        const jName = (j.company_name || j.employer_name || j.employer?.company_name || '').toLowerCase().trim();
        const jLogo = j.company_logo || j.employer?.company_logo || j.employer?.profile_photo;
        if (jLogo && (jName === normName || (!normName && jLogo) || (normName.includes('msd') && jName.includes('msd')))) {
          return jLogo;
        }
      }
    }
  } catch {}

  return null;
}

export function normalizeResponsibilities(rawResponsibilities, rawRequirements) {
  let list = [];
  if (Array.isArray(rawResponsibilities)) {
    list = rawResponsibilities.map(r => String(r || '').trim()).filter(Boolean);
  } else if (typeof rawResponsibilities === 'string' && rawResponsibilities.trim()) {
    list = rawResponsibilities
      .split('\n')
      .map(r => r.replace(/^[•\-\*\d\.]+\s*/, '').trim())
      .filter(Boolean);
  } else if (Array.isArray(rawRequirements)) {
    list = rawRequirements.map(r => String(r || '').trim()).filter(Boolean);
  } else if (typeof rawRequirements === 'string' && rawRequirements.trim()) {
    list = rawRequirements
      .split('\n')
      .map(r => r.replace(/^[•\-\*\d\.]+\s*/, '').trim())
      .filter(Boolean);
  }

  return list;
}

// The server's reading of the signed-in candidate's resume against a job. Null for visitors.
export function normalizeMatch(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    score: typeof raw.score === 'number' ? raw.score : null,
    status: raw.status || 'OK',
    matched: Array.isArray(raw.matched_skills) ? raw.matched_skills : [],
    missing: Array.isArray(raw.missing_skills) ? raw.missing_skills : [],
    resumeId: raw.resume_id != null ? String(raw.resume_id) : null,
    resumeName: raw.resume_name || ''
  };
}

export function normalizeJobRecord(raw, appliedJobIds = null) {
  if (!raw || typeof raw !== 'object') return null;

  const id = String(raw.id || raw.pk || '');
  const title = raw.title || 'Position';
  const companyName = raw.company_name || 'Employer';
  const companyLogo = resolveCompanyLogo(raw.company_logo, companyName, raw.employer);
  const companyInitials = companyName ? companyName.charAt(0).toUpperCase() : 'E';

  const locationName = formatLocationPath(raw.location_name || (raw.locations && raw.locations.length > 0 ? raw.locations[0].full_path : '')) || 'Location Not Specified';
  const rawAppType = String(raw.application_type || raw.applicationType || '').toUpperCase();
  const applicationType = (rawAppType.includes('SIMPLE') || rawAppType.includes('LOCAL')) ? 'SIMPLE_LOCAL' : 'PROFILE_RESUME';

  const workMode = raw.work_mode_name || raw.workMode || (raw.work_mode === 1 ? 'Remote' : raw.work_mode === 2 ? 'Hybrid' : 'On-site');
  const categoryName = raw.category_name || (typeof raw.category === 'object' ? raw.category?.name : raw.category) || '';
  const industryId = raw.industry_id || raw.industryId || (raw.category?.parent ? raw.category.parent.id : (raw.category?.id || null));
  const industryName = raw.industry_name || raw.industryName || (raw.category?.parent ? raw.category.parent.name : categoryName);
  const departmentId = raw.department_id || raw.departmentId || (raw.category?.parent ? raw.category.id : null);
  const departmentName = raw.department_name || raw.departmentName || raw.department || (raw.category?.parent ? categoryName : '');

  const salaryMin = raw.salary_min ? Number(raw.salary_min) : null;
  const salaryMax = raw.salary_max ? Number(raw.salary_max) : null;
  let salaryDisplay = 'Salary not disclosed';
  if (salaryMin && salaryMax) {
    salaryDisplay = `₹${salaryMin.toLocaleString('en-IN')} - ₹${salaryMax.toLocaleString('en-IN')}`;
  } else if (salaryMin) {
    salaryDisplay = `₹${salaryMin.toLocaleString('en-IN')}`;
  }
  if (raw.salary_period) {
    salaryDisplay += `/${raw.salary_period}`;
  }

  const skillsList = Array.isArray(raw.skills) ? raw.skills.map(s => typeof s === 'string' ? s : s.name) : [];
  const responsibilitiesList = normalizeResponsibilities(raw.responsibilities, raw.requirements);
  const hasApplied = Boolean(raw.is_applied || (appliedJobIds && appliedJobIds.has(id)));

  const todayStr = new Date().toISOString().split('T')[0];
  const deadlineRaw = raw.application_deadline || raw.deadline || null;
  const deadlineDateStr = deadlineRaw ? String(deadlineRaw).split('T')[0] : null;
  const isDeadlinePassed = Boolean(deadlineDateStr && deadlineDateStr < todayStr);
  const statusStr = String(raw.status || raw.status_label || '').toUpperCase();
  const isExpired = Boolean(raw.is_expired || isDeadlinePassed || statusStr === 'EXPIRED');

  return {
    id,
    title,
    company: companyName,
    companyName,
    companyLogo,
    companyInitials,
    location: locationName,
    locationName,
    locations: raw.locations || [],
    category: categoryName,
    categoryName,
    industryId,
    industryName,
    departmentId,
    departmentName,
    department: departmentName,
    workMode,
    applicationType,
    salary: salaryDisplay,
    salaryMin,
    salaryMax,
    salaryPeriod: raw.salary_period || '',
    experienceMin: raw.experience_min ?? null,
    experienceMax: raw.experience_max ?? null,
    educationRequirement: raw.education_requirement || '',
    employmentType: raw.employment_type || '',
    openings: raw.openings ?? null,
    benefits: Array.isArray(raw.benefits) ? raw.benefits : [],
    hideSalary: Boolean(raw.hide_salary),
    deadline: deadlineDateStr,
    applicationDeadline: deadlineDateStr,
    isDeadlinePassed,
    isExpired,
    match: normalizeMatch(raw.match),
    interestMatch: raw.interest_match || null,
    status: isExpired ? 'EXPIRED' : (raw.status || 'PUBLISHED'),
    skills: skillsList,
    description: raw.description || '',
    responsibilities: responsibilitiesList,
    responsibilitiesList,
    isSaved: Boolean(raw.is_saved),
    hasApplied,
    isApplied: hasApplied,
    publishedAt: raw.published_at || raw.created_at || new Date().toISOString(),
    companyProfile: raw.company_profile ? {
      id: raw.company_profile.id || null,
      name: raw.company_profile.company_name || companyName,
      logo: resolveCompanyLogo(raw.company_profile.company_logo, companyName, raw.employer) || companyLogo,
      initials: raw.company_profile.company_initials || companyInitials,
      description: raw.company_profile.description || '',
      website: raw.company_profile.website || '',
      email: raw.company_profile.email || '',
      phone: raw.company_profile.phone || '',
      location: raw.company_profile.location || '',
      industry: raw.company_profile.industry || '',
      verificationStatus: raw.company_profile.verification_status || '',
      isVerified: Boolean(raw.company_profile.is_verified),
      trustLevel: raw.company_profile.trust_level || 'NEW'
    } : {
      id: null,
      name: companyName,
      logo: companyLogo,
      initials: companyInitials,
      description: '',
      website: '',
      email: '',
      phone: '',
      location: '',
      industry: '',
      verificationStatus: '',
      isVerified: false,
      trustLevel: 'NEW'
    }
  };
}

export function getAppliedJobIdsFromStorage() {
  try {
    const user = getAuthenticatedUser();
    const userEmail = (user?.email || '').toLowerCase().trim();
    const userId = String(user?.id || '');

    const stored = localStorage.getItem('tnjobz_candidate_applications');
    if (!stored) return new Set();
    const apps = JSON.parse(stored);
    const appliedIds = new Set();
    if (Array.isArray(apps)) {
      apps.forEach(a => {
        const candEmail = (a.candidate?.email || a.email || '').toLowerCase().trim();
        const candId = String(a.candidate?.id || a.candidate_id || '');
        const matchesUser = !userEmail || !candEmail || candEmail === userEmail || candId === userId;
        const jId = a.job_id || a.job?.id || a.jobId;
        if (matchesUser && jId) {
          appliedIds.add(String(jId));
        }
      });
    }
    return appliedIds;
  } catch {
    return new Set();
  }
}

let cachedAppliedJobIds = null;
let lastAppliedFetchTime = 0;

export async function getCandidateAppliedJobIds(forceRefresh = false) {
  const localSet = getAppliedJobIdsFromStorage();
  const now = Date.now();
  if (!forceRefresh && cachedAppliedJobIds && (now - lastAppliedFetchTime < 30000)) {
    localSet.forEach(id => cachedAppliedJobIds.add(id));
    return cachedAppliedJobIds;
  }

  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/candidate/applications/`);
    if (response.ok) {
      const data = await response.json();
      const rawList = Array.isArray(data) ? data : (data.results || []);
      const set = new Set(localSet);
      rawList.forEach(app => {
        const jId = app.job?.id || app.job_id || app.job || app.jobId;
        if (jId) set.add(String(jId));
      });
      cachedAppliedJobIds = set;
      lastAppliedFetchTime = now;
      return set;
    }
  } catch (err) {
    console.warn("Failed to fetch candidate applications for applied status:", err);
  }

  cachedAppliedJobIds = localSet;
  lastAppliedFetchTime = now;
  return localSet;
}

/**
 * Fetch candidate jobs with search, filtering, and tab controls from Django API & local storage
 */
export async function getCandidateJobs(params = {}) {
  const {
    search = '',
    tab = 'for-you',
    category = '',
    industryId = '',
    departmentId = '',
    location = '',
    jobType = '',
    workMode = '',
    candidateDistrict = '',
  } = params;

  // Saved jobs go through the same search and filters as every other tab.
  if (tab === 'saved') {
    const saved = await getCandidateSavedJobs();
    const jobs = applyJobFilters(saved.jobs, params);
    return { jobs, totalCount: jobs.length, hasRecommendations: false };
  }

  const query = new URLSearchParams();
  if (search) query.append('search', search);
  query.append('tab', tab);
  if (industryId) query.append('industry', industryId);
  if (departmentId) query.append('department', departmentId);
  else if (category) query.append('category', category);
  if (location) query.append('location', location);
  if (workMode) query.append('work_mode', workMode);
  if (jobType) query.append('job_type', jobType);

  query.append('page_size', '100');
  const url = `${API_BASE_URL}/accounts/candidate/jobs/?${query.toString()}`;
  const [, appliedJobIds, jobsResponse] = await Promise.all([
    loadCompanyLogos(),
    getCandidateAppliedJobIds(),
    authenticatedFetch(url).catch(err => {
      console.warn("Backend fetch candidate jobs warning:", err);
      return null;
    }),
  ]);

  // Only live jobs from the server. A failed request is an error, not an empty list.
  if (!jobsResponse || !jobsResponse.ok) {
    throw new Error('Could not load jobs from the server.');
  }
  let data = await jobsResponse.json();
  let rawList = Array.isArray(data) ? data : (data.results || []);
  const hasRecommendations = Boolean(data.has_recommendations);
  // Keep reading while the server has more, so no job is left off the page.
  for (let page = 2; data && data.next && page <= 6; page += 1) {
    const next = await authenticatedFetch(`${url}&page=${page}`).catch(() => null);
    if (!next || !next.ok) break;
    data = await next.json();
    rawList = rawList.concat(data.results || []);
  }
  const backendJobs = rawList.map(raw => normalizeJobRecord(raw, appliedJobIds)).filter(j => j && !j.isExpired);

  let jobs = backendJobs.map(j => {
    const hasApplied = Boolean(j.hasApplied || (appliedJobIds && appliedJobIds.has(String(j.id))));
    return { ...j, hasApplied, isApplied: hasApplied };
  });

  jobs = applyJobFilters(jobs, params);

  // Jobs in the candidate's home district first, unless they picked a location themselves.
  const targetDist = (candidateDistrict || '').toLowerCase().trim();
  jobs = jobs.map(j => ({
    ...j,
    isLocationMatch: Boolean(targetDist && (j.location || '').toLowerCase().includes(targetDist)),
  }));
  if (!location && targetDist) {
    jobs.sort((a, b) => Number(b.isLocationMatch) - Number(a.isLocationMatch));
  }

  // The candidate's own specializations first, then their industry, then every other job.
  // Sorting is stable, so the home-district order above still applies inside each group.
  if (tab === 'for-you') {
    const rank = (j) => (j.interestMatch === 'specialization' ? 2 : j.interestMatch === 'industry' ? 1 : 0);
    jobs = [...jobs].sort((a, b) => rank(b) - rank(a));
  }

  // "Nearby" is the home district only; "Recent" is newest first.
  if (tab === 'nearby') {
    jobs = jobs.filter(j => j.isLocationMatch);
  } else if (tab === 'recent') {
    jobs = [...jobs].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  }

  return { jobs, totalCount: jobs.length, hasRecommendations };
}

// Search and filters applied the same way to every list of jobs.
function applyJobFilters(list, params = {}) {
  const { search = '', category = '', industryId = '', departmentId = '', location = '', experience = '', jobType = '', workMode = '' } = params;
  let jobs = list;
  if (search) {
    const q = search.toLowerCase();
    jobs = jobs.filter(j =>
      String(j.title || '').toLowerCase().includes(q) ||
      (j.companyName || j.company || '').toLowerCase().includes(q) ||
      (j.description || '').toLowerCase().includes(q) ||
      (j.skills || []).some(sk => String(sk).toLowerCase().includes(q))
    );
  }
  if (industryId) {
    const ind = String(industryId).toLowerCase().trim();
    jobs = jobs.filter(j => {
      const jIndName = String(j.industryName || '').toLowerCase().trim();
      const jIndId = String(j.industryId || '').trim();
      const jCatName = String(j.categoryName || j.category || '').toLowerCase().trim();
      const jCatId = String(j.category || '').trim();
      return jIndName.includes(ind) || jIndId === ind || jCatName.includes(ind) || jCatId === ind;
    });
  }
  if (departmentId) {
    const dept = String(departmentId).toLowerCase().trim();
    jobs = jobs.filter(j => {
      const jDeptName = String(j.departmentName || '').toLowerCase().trim();
      const jDeptId = String(j.departmentId || '').trim();
      const jCatName = String(j.categoryName || j.category || '').toLowerCase().trim();
      const jCatId = String(j.category || '').trim();
      return jDeptName.includes(dept) || jDeptId === dept || jCatName.includes(dept) || jCatId === dept;
    });
  }
  if (!industryId && !departmentId && category) {
    const c = String(category).toLowerCase().trim();
    jobs = jobs.filter(j => {
      const catName = String(j.categoryName || j.category || '').toLowerCase().trim();
      const catId = String(j.category || '').trim();
      return catName.includes(c) || catId === c;
    });
  }
  if (location) {
    const l = location.toLowerCase().trim();
    jobs = jobs.filter(j => (j.location || j.locationName || '').toLowerCase().includes(l));
  }
  if (workMode) {
    const w = workMode.toLowerCase().trim();
    jobs = jobs.filter(j => (j.workMode || '').toLowerCase().includes(w));
  }
  if (jobType) {
    const jt = jobType.toLowerCase().trim();
    jobs = jobs.filter(j => (j.applicationType || '').toLowerCase().includes(jt));
  }
  if (experience === 'entry') {
    jobs = jobs.filter(j => (j.experienceMin || 0) <= 2);
  } else if (experience === 'mid') {
    jobs = jobs.filter(j => (j.experienceMin || 0) >= 3 && (j.experienceMin || 0) <= 5);
  } else if (experience === 'senior') {
    jobs = jobs.filter(j => (j.experienceMin || 0) >= 6);
  }
  return jobs;
}

/**
 * Fetch Saved Jobs for authenticated candidate
 */
export async function getCandidateSavedJobs() {
  const url = `${API_BASE_URL}/accounts/candidate/saved-jobs/`;
  const [, appliedJobIds, response] = await Promise.all([
    loadCompanyLogos(),
    getCandidateAppliedJobIds(),
    authenticatedFetch(url),
  ]);

  if (!response.ok) {
    return { jobs: [], totalCount: 0 };
  }

  const data = await response.json();
  const rawList = Array.isArray(data) ? data : (data.results || []);
  const jobs = rawList
    .map(sj => normalizeJobRecord(sj.job, appliedJobIds))
    .filter(Boolean)
    .map(j => ({ ...j, isSaved: true }));

  return {
    jobs,
    totalCount: jobs.length
  };
}

/**
 * Fetch Filter Options taxonomy
 */
export async function getJobFilterOptions() {
  try {
    const [catRes, locRes] = await Promise.all([
      fetch(`${API_BASE_URL}/accounts/job-categories/`),
      fetch(`${API_BASE_URL}/accounts/locations/`)
    ]);

    const categories = catRes.ok ? await catRes.json() : [];
    const allCats = Array.isArray(categories) ? categories : (categories.results || []);
    cachedAllCategories = allCats;
    // Industries created by Super Admin (top-level categories where parent is null/empty)
    const industries = allCats.filter(c => !c.parent && c.is_active !== false);
    // Departments created by Super Admin (child categories where parent is set)
    const departments = allCats.filter(c => Boolean(c.parent) && c.is_active !== false);

    const rawLocations = locRes.ok ? await locRes.json() : [];
    const dbLocs = Array.isArray(rawLocations) ? rawLocations : (rawLocations.results || []);

    // Filter out test/junk entries from DB like XXX, YYY
    const validDbLocs = dbLocs
      .filter(l => l && l.name && !['xxx', 'yyy'].includes(l.name.toLowerCase().trim()))
      .map(l => l.name.trim());

    // Official districts and popular hubs
    const popularDistricts = [
      'Madurai',
      'Chennai',
      'Coimbatore',
      'Tiruchirappalli',
      'Salem',
      'Tirunelveli',
      'Erode',
      'Vellore',
      'Thanjavur',
      'Dindigul',
      'Cuddalore',
      'Kanchipuram',
      'Tambaram',
      'Bengaluru',
      'Hyderabad',
      'Mumbai',
      'Delhi'
    ];

    const allLocationNames = Array.from(new Set([...validDbLocs, ...popularDistricts]));
    const formattedLocations = allLocationNames.map((name) => ({
      id: name,
      name
    }));

    return {
      industries,
      categories: industries,
      departments,
      allCategories: allCats,
      locations: formattedLocations,
      experienceRanges: [
        { id: 'entry', label: '0–2 Years' },
        { id: 'mid', label: '3–5 Years' },
        { id: 'senior', label: '6+ Years' }
      ],
      jobTypes: [
        { id: 'PROFILE_RESUME', label: 'Professional (Resume Required)' },
        { id: 'SIMPLE_LOCAL', label: 'Simple Local (No Resume)' }
      ],
      workModes: [
        { id: 'Remote', label: 'Remote' },
        { id: 'Hybrid', label: 'Hybrid' },
        { id: 'On-site', label: 'On-site' }
      ]
    };
  } catch {
    return {
      industries: [],
      categories: [],
      departments: [],
      allCategories: [],
      locations: [],
      experienceRanges: [],
      jobTypes: [],
      workModes: []
    };
  }
}

/**
 * Fetch Job Details by ID
 */
// countView: true only for the job page itself, so the recruiter's view count is not
// inflated by the apply page or other screens that load the same job.
// resumeId: score this resume of the candidate instead of the default one.
export async function getCandidateJobDetails(jobId, { countView = false, resumeId = null } = {}) {
  const query = [countView ? 'view=1' : '', resumeId ? `resume_id=${encodeURIComponent(resumeId)}` : ''].filter(Boolean).join('&');
  const url = `${API_BASE_URL}/accounts/candidate/jobs/${jobId}/${query ? `?${query}` : ''}`;
  const [, appliedJobIds, response] = await Promise.all([
    loadCompanyLogos(),
    getCandidateAppliedJobIds(),
    authenticatedFetch(url).catch(err => {
      console.warn("Backend getCandidateJobDetails warning:", err);
      return null;
    }),
  ]);
  const hasAppliedFromHistory = appliedJobIds && appliedJobIds.has(String(jobId));

  try {
    if (response && response.ok) {
      const data = await response.json();
      const normalized = normalizeJobRecord(data, appliedJobIds);
      if (hasAppliedFromHistory && normalized) {
        normalized.hasApplied = true;
        normalized.isApplied = true;
      }
      return normalized;
    }
  } catch (err) {
    console.warn("Backend getCandidateJobDetails warning:", err);
  }

  return null;
}

/**
 * Jobs like this one, and the employer's other open jobs.
 */
export async function getSimilarJobs(jobId) {
  try {
    const [, appliedJobIds, response] = await Promise.all([
      loadCompanyLogos(),
      getCandidateAppliedJobIds(),
      authenticatedFetch(`${API_BASE_URL}/accounts/candidate/jobs/${jobId}/similar/`),
    ]);
    if (!response.ok) return { similar: [], companyJobs: [] };
    const data = await response.json();
    const read = (list) => (Array.isArray(list) ? list : []).map(raw => normalizeJobRecord(raw, appliedJobIds)).filter(Boolean);
    return { similar: read(data.similar), companyJobs: read(data.company_jobs) };
  } catch (err) {
    console.warn('Similar jobs warning:', err);
    return { similar: [], companyJobs: [] };
  }
}

/**
 * A company's public page: its details and every job it is hiring for.
 * Resolves to null when the company does not exist.
 */
export async function getCompanyPage(companyId) {
  try {
    const [, appliedJobIds, response] = await Promise.all([
      loadCompanyLogos(),
      getCandidateAppliedJobIds(),
      authenticatedFetch(`${API_BASE_URL}/accounts/candidate/companies/${companyId}/`),
    ]);
    if (!response.ok) return null;
    const data = await response.json();
    const jobs = (Array.isArray(data.jobs) ? data.jobs : []).map(raw => normalizeJobRecord(raw, appliedJobIds)).filter(Boolean);
    const raw = data.company || {};
    const name = raw.company_name || 'Employer';
    return {
      id: raw.id || companyId,
      name,
      logo: resolveCompanyLogo(raw.company_logo, name, null),
      initials: raw.company_initials || name.charAt(0).toUpperCase(),
      description: raw.description || '',
      website: raw.website || '',
      email: raw.email || '',
      phone: raw.phone || '',
      location: raw.location || '',
      industry: raw.industry || '',
      isVerified: Boolean(raw.is_verified),
      openJobsCount: Number(data.open_jobs_count) || jobs.length,
      jobs,
    };
  } catch (err) {
    console.warn('Company page warning:', err);
    return null;
  }
}

/**
 * Toggle Save/Bookmark state for job in Django API
 */
export async function toggleSavedCandidateJob(jobId) {
  const url = `${API_BASE_URL}/accounts/candidate/jobs/${jobId}/save/`;
  const response = await authenticatedFetch(url, {
    method: 'POST'
  });

  if (!response.ok) {
    const resData = await response.json().catch(() => ({}));
    throw new Error(resData.detail || 'Failed to toggle saved job.');
  }

  const data = await response.json();
  return {
    isSaved: data.isSaved,
    savedJobIds: data.savedJobIds || []
  };
}

export async function applyCandidateJob(jobId, payload = {}) {
  const { submitCandidateApplication } = await import('./candidateApplicationsService');
  const res = await submitCandidateApplication({ jobId, ...payload });
  if (res && res.success) {
    if (cachedAppliedJobIds) {
      cachedAppliedJobIds.add(String(jobId));
    }
  }
  return res;
}

export async function quickApplyJob(jobId, jobData = {}) {
  const { submitCandidateApplication } = await import('./candidateApplicationsService');
  const res = await submitCandidateApplication({ jobId, ...jobData });
  if (res && res.success) {
    if (cachedAppliedJobIds) {
      cachedAppliedJobIds.add(String(jobId));
    }
  }
  return res;
}

export async function getDepartmentsForIndustry(industryId) {
  if (!industryId) return [];
  try {
    const response = await fetch(`${API_BASE_URL}/accounts/job-categories/?parent_id=${industryId}`);
    if (response.ok) {
      const data = await response.json();
      const list = Array.isArray(data) ? data : (data.results || []);
      const activeList = list.filter(c => c.is_active !== false);
      if (activeList.length > 0) return activeList;
    }
  } catch (err) {
    console.warn("Failed to fetch departments for industry:", err);
  }

  if (cachedAllCategories.length > 0) {
    return cachedAllCategories.filter(c => 
      (String(c.parent) === String(industryId) || c.parent_name === industryId) && c.is_active !== false
    );
  }

  return [];
}
