import { authenticatedFetch } from '../auth/adminAuthService';
import { getRecruiterJobsData, fetchRecruiterJobsFromApi, getAuthenticatedRecruiterInfo } from './recruiterJobsService';
import { getRecruiterApplicationsData, fetchRecruiterApplicationsFromApi } from './recruiterApplicationsService';
import { getRecruiterInterviewsData, fetchRecruiterInterviewsFromApi } from './recruiterInterviewsService';
import { getRecruiterCommerceSummary, fetchCommerceSummaryService } from './recruiterCommerceService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
const DASHBOARD_CACHE_KEY_PREFIX = 'statejobz_recruiter_dashboard';

function getDashboardCacheKey() {
  const email = (getAuthenticatedRecruiterInfo()?.email || '').toLowerCase().trim();
  return email ? `${DASHBOARD_CACHE_KEY_PREFIX}_${email}` : `${DASHBOARD_CACHE_KEY_PREFIX}_default`;
}

export function getRecruiterDashboardData() {
  const auth = getAuthenticatedRecruiterInfo();
  const jobsData = getRecruiterJobsData();
  const appsData = getRecruiterApplicationsData();
  const interviewsData = getRecruiterInterviewsData();
  const commerce = getRecruiterCommerceSummary();

  const jobsList = jobsData.jobs || [];
  const appsList = appsData.applications || [];
  const interviewsList = (interviewsData.interviews || []).filter(
    i => String(i.status || '').toUpperCase() !== 'CANCELLED'
  );

  const activeJobs = jobsList.filter(j => {
    const s = String(j.status || '').toUpperCase();
    return s === 'PUBLISHED' || s === 'ACTIVE' || s === 'OPEN';
  }).length;

  const totalApplications = appsList.length;

  const shortlistedCount = appsList.filter(a => {
    const s = String(a.status || '').toUpperCase();
    return s === 'SHORTLISTED';
  }).length;

  const pendingCount = appsList.filter(a => {
    const s = String(a.status || '').toUpperCase();
    return s === 'APPLIED' || s === 'UNDER_REVIEW' || s === 'PENDING';
  }).length;

  const interviewsCount = interviewsList.length;

  // This month's hires: an accepted offer counts as much as a selection.
  const thisMonth = new Date();
  const hiredCount = appsList.filter(a => {
    const s = String(a.status || '').toUpperCase();
    if (!['SELECTED', 'ACCEPTED', 'HIRED'].includes(s)) return false;
    const when = new Date(a.updated_at || a.applied_at);
    return when.getMonth() === thisMonth.getMonth() && when.getFullYear() === thisMonth.getFullYear();
  }).length;

  const jobCredits = commerce?.credits?.available ?? commerce?.credits?.balance ?? 0;
  const walletBalance = commerce?.wallet?.formatted_balance || '₹0.00';

  // Recent applications (top 5 sorted by date)
  const recentApplications = [...appsList]
    .sort((a, b) => new Date(b.applied_at || 0) - new Date(a.applied_at || 0))
    .slice(0, 5)
    .map(app => {
      const cand = app.candidate || {};
      const fullName = cand.full_name || app.candidate_name || 'Candidate';

      return {
        id: String(app.id),
        candidate_name: fullName,
        candidate_initials: (fullName.charAt(0) || 'C').toUpperCase(),
        job_title: app.job?.title || app.job_title || 'Position',
        status: app.status || 'APPLIED',
        applied_time: app.applied_time || 'Recently',
        match_score: app.match_score ?? null,
        match_details: app.match_details || null,
        current_ctc: app.current_ctc || '',
        notice_period: app.notice_period || '',
        screening_answers: app.screening_answers || [],
        screening_summary: app.screening_summary || null,
        offer: app.offer || null,
        feedback_summary: app.feedback_summary || null,
        recruiter_notes: app.recruiter_notes || [],
        raw_app: app
      };
    });

  // Only interviews that are on today's date (local date, not UTC) and not finished or cancelled.
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const interviewsToday = interviewsList
    .filter(i => i.scheduled_date === todayStr && !['COMPLETED', 'CANCELLED', 'CANCELED'].includes(String(i.status || '').toUpperCase()))
    .slice(0, 5)
    .map(inv => {
      const cand = inv.candidate || {};
      return {
        id: String(inv.id),
        candidate_name: cand.full_name || inv.candidateName || 'Candidate',
        job_title: inv.job?.title || inv.jobTitle || 'Role',
        time: inv.scheduled_time || '',
        type: (inv.interview_type || 'ONLINE').replace('_', ' '),
        date: inv.scheduled_date
      };
    });

  return {
    recruiter: auth,
    company: {
      company_name: auth?.companyName || 'My Company'
    },
    wallet_balance: walletBalance,
    metrics: {
      active_jobs: activeJobs,
      total_applications: totalApplications,
      shortlisted: shortlistedCount,
      pending: pendingCount,
      interviews: interviewsCount,
      hired: hiredCount,
      job_credits: jobCredits
    },
    recent_applications: recentApplications,
    interviews_today: interviewsToday
  };
}

export async function fetchRecruiterDashboardFromApi() {
  // The dashboard is built from the four lists below, so it fails when any of them fails.
  let failed = false;
  try {
    const results = await Promise.all([
      fetchRecruiterJobsFromApi(),
      fetchRecruiterApplicationsFromApi(),
      fetchRecruiterInterviewsFromApi(),
      fetchCommerceSummaryService()
    ]);
    failed = results.some(r => r?.loadFailed);
  } catch (err) {
    console.warn("fetchRecruiterDashboardFromApi warning:", err);
    failed = true;
  }

  // The summary numbers from the server are only a cached extra.
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/recruiter/dashboard/`);
    if (response.ok) {
      const apiData = await response.json();
      if (apiData && apiData.metrics) {
        localStorage.setItem(getDashboardCacheKey(), JSON.stringify(apiData));
      }
    }
  } catch (err) {
    console.warn("fetchRecruiterDashboardFromApi summary warning:", err);
  }

  const data = getRecruiterDashboardData();
  return failed ? { ...data, loadFailed: true } : data;
}

export async function createJobDraftService(jobPayload) {
  console.log("Job Draft payload:", jobPayload);
  return { success: true, status: 'Draft' };
}
