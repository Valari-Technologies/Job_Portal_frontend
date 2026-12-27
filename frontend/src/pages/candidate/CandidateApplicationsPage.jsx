import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import CandidateLayout from '../../components/candidate/layout/CandidateLayout';
import { useCandidateUser } from '../../context/CandidateUserContext';
import { 
  getCandidateApplications, 
  getCandidateApplicationSummary,
  getStatusConfig,
  formatApplicationDate,
  withdrawCandidateApplication
} from '../../services/candidate/candidateApplicationsService';
import { fetchCandidateEngagement } from '../../services/engagementService';
import ApplicationEngagement from '../../components/candidate/applications/ApplicationEngagement';
import { showAlert, showConfirm } from '../../utils/dialog';
import { 
  ArrowLeft, 
  FolderKanban, 
  Video, 
  CheckCircle2, 
  AlertCircle, 
  RotateCcw,
  Building2,
  ExternalLink,
  Search,
  Clock,
  X
} from 'lucide-react';

// Accepted and rejected applications are already decided. The server applies the same rule.
const WITHDRAWABLE = ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'SELECTED'];

export default function CandidateApplicationsPage() {
  const navigate = useNavigate();
  const { profile } = useCandidateUser();

  const [activeTab, setActiveTab] = useState('all');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [summary, setSummary] = useState(null); // null means uninitialized/loading, object holds count
  const [summaryError, setSummaryError] = useState(false);

  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  // Unread messages and interview times waiting, keyed by application id.
  const [engagement, setEngagement] = useState({});
  const [withdrawingId, setWithdrawingId] = useState(null);

  // Fetch Applications & Summary Metrics from Service Layer
  const loadApplicationsData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setSummaryError(false);

    try {
      const [sumData, appData] = await Promise.all([
        getCandidateApplicationSummary(),
        getCandidateApplications({ tab: activeTab })
      ]);

      if (sumData) {
        setSummary(sumData);
      } else {
        setSummaryError(true);
      }

      setApplications(appData.applications || []);
    } catch (err) {
      console.error('Failed to load candidate applications:', err);
      setError("We couldn't load your applications. Please try again.");
      setSummaryError(true);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      setIsLoading(true);
      setError(null);
      setSummaryError(false);
      try {
        const [sumData, appData] = await Promise.all([
          getCandidateApplicationSummary(),
          getCandidateApplications({ tab: activeTab })
        ]);
        if (isMounted) {
          if (sumData) {
            setSummary(sumData);
          } else {
            setSummaryError(true);
          }
          setApplications(appData.applications || []);
        }
      } catch (err) {
        console.error('Failed to load candidate applications:', err);
        if (isMounted) {
          setError("We couldn't load your applications. Please try again.");
          setSummaryError(true);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadData();
    return () => { isMounted = false; };
  }, [activeTab]);

  useEffect(() => {
    let active = true;
    fetchCandidateEngagement().then((res) => {
      if (active && res.success) setEngagement(res.data.applications);
    });
    return () => { active = false; };
  }, []);

  const refreshEngagement = async ({ booked } = {}) => {
    const res = await fetchCandidateEngagement();
    if (res.success) setEngagement(res.data.applications);
    if (booked) await loadApplicationsData();
  };

  const handleWithdraw = async (app) => {
    const interviewNote = app.interview && !app.interview.isPast ? ' Your scheduled interview will be cancelled.' : '';
    const wasSelected = app.status === 'SELECTED';
    const confirmed = await showConfirm(
      wasSelected
        ? `${app.companyName} has selected you for ${app.jobTitle}. Do you want to decline and give up this job?${interviewNote} This cannot be undone, and you cannot apply to this job again.`
        : `Withdraw your application for ${app.jobTitle} at ${app.companyName}?${interviewNote} This cannot be undone, and you cannot apply to this job again.`,
      wasSelected
        ? { title: 'Decline this selection?', confirmLabel: 'Decline', danger: true }
        : { title: 'Withdraw application?', confirmLabel: 'Withdraw', danger: true }
    );
    if (!confirmed) return;
    setWithdrawingId(app.id);
    const res = await withdrawCandidateApplication(app.id);
    setWithdrawingId(null);
    if (!res.success) await showAlert(res.message);
    // Reload either way: a refusal usually means the application changed since it was shown.
    await refreshEngagement({ booked: true });
  };

  // Render Status Badge using central normalized statusConfig
  const renderStatusBadge = (status) => {
    const config = getStatusConfig(status);
    return (
      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${config.badgeClass}`}>
        {config.label}
      </span>
    );
  };

  const getStageTrackerInfo = (app) => {
    const st = String(app?.status || 'APPLIED').toUpperCase();
    const steps = ['Applied', 'Under Review', 'Shortlisted', 'Selected'];
    if (st === 'REJECTED') {
      return {
        steps,
        activeIndex: 1,
        isRejected: true,
        isSelected: false,
        title: 'Application Not Selected',
        subtitle: app?.remarks || 'The employer has decided not to move forward with this application.'
      };
    }
    if (st === 'WITHDRAWN') {
      return {
        steps,
        activeIndex: 0,
        isRejected: true,
        isSelected: false,
        title: 'Application Withdrawn',
        subtitle: 'You withdrew this application.'
      };
    }
    if (['SELECTED', 'ACCEPTED', 'HIRED', 'OFFER_ACCEPTED'].includes(st)) {
      const accepted = ['ACCEPTED', 'OFFER_ACCEPTED'].includes(st);
      return {
        steps,
        activeIndex: 3,
        isRejected: false,
        isSelected: true,
        title: accepted ? 'Offer Accepted' : 'Offer / Selected',
        subtitle: accepted
          ? 'You accepted the offer. The recruiter will share the joining formalities.'
          : (app?.remarks || 'Congratulations! You have been selected for this position.')
      };
    }
    if (st === 'SHORTLISTED') {
      return {
        steps,
        activeIndex: 2,
        isRejected: false,
        isSelected: false,
        title: 'Shortlisted by Employer',
        subtitle: app?.remarks || 'Great news! Your profile is shortlisted for the next hiring step.'
      };
    }
    if (['UNDER_REVIEW', 'VIEWED'].includes(st)) {
      return {
        steps,
        activeIndex: 1,
        isRejected: false,
        isSelected: false,
        title: 'Profile Under Review',
        subtitle: app?.remarks || (app?.reviewedAt
          ? `The employer opened your application on ${formatApplicationDate(app.reviewedAt)} and is reviewing your profile and resume.`
          : 'The hiring team is currently reviewing your profile and resume.')
      };
    }
    return {
      steps,
      activeIndex: 0,
      isRejected: false,
      isSelected: false,
      title: 'Application Submitted',
      subtitle: app?.remarks || 'Your application has been sent and is awaiting recruiter review.'
    };
  };

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (applications || []).filter((app) => {
      const st = String(app.status || 'APPLIED').toUpperCase();
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'UNDER_REVIEW') {
          if (!['UNDER_REVIEW', 'VIEWED'].includes(st)) return false;
        } else if (statusFilter === 'INTERVIEW') {
          if (!['INTERVIEW', 'INTERVIEW_SCHEDULED'].includes(st) && !app.interview) return false;
        } else if (statusFilter === 'SELECTED') {
          if (!['SELECTED', 'ACCEPTED', 'HIRED', 'OFFER_ACCEPTED'].includes(st)) return false;
        } else if (st !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const title = String(app.jobTitle || '').toLowerCase();
        const company = String(app.companyName || '').toLowerCase();
        if (!title.includes(q) && !company.includes(q)) return false;
      }
      return true;
    });
  }, [applications, statusFilter, searchQuery]);

  const firstName = profile?.firstName || 'Candidate';
  const userAvatar = profile?.avatarUrl;

  return (
    <CandidateLayout>
      <div className="space-y-6 sm:space-y-8 animate-fadeIn font-sans pb-12">
        
        {/* --- MOBILE COMPACT HEADER (Visible on sm:hidden matching Figma/Mobile references) --- */}
        <div className="sm:hidden flex items-center justify-between py-2 border-b border-slate-150">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/candidate/dashboard')}
              aria-label="Go back to dashboard"
              className="p-1.5 text-slate-700 hover:text-[#3B00FF] rounded-xl hover:bg-indigo-50 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5 stroke-[2.5]" />
            </button>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              My Applications
            </h1>
          </div>

          <button
            type="button"
            onClick={() => navigate('/candidate/profile')}
            className="h-9 w-9 rounded-full bg-white border border-black overflow-hidden flex items-center justify-center shrink-0 cursor-pointer"
          >
            {userAvatar ? (
              <img src={userAvatar} alt={firstName} className="h-full w-full object-cover" />
            ) : (
              <span className="text-xs font-black text-slate-900">{firstName.charAt(0)}</span>
            )}
          </button>
        </div>

        {/* --- DESKTOP TITLE HEADER (Visible on sm: and up matching Desktop Reference Image 1) --- */}
        <div className="hidden sm:block space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            My Applications
          </h1>
          <p className="text-xs sm:text-sm font-bold text-slate-500">
            Track and manage your job hunt progress.
          </p>
        </div>

        {/* --- SUMMARY METRIC CARDS GRID (Matching Desktop Image 1 & Mobile Figma) --- */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
          
          {/* Card 1: TOTAL APPLICATIONS */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs space-y-2">
            <span className="text-[10px] sm:text-xs font-black text-indigo-900/60 uppercase tracking-wider">
              Total Applications
            </span>
            {isLoading ? (
              <div className="h-8 w-16 bg-slate-200 animate-pulse rounded-lg" />
            ) : summaryError ? (
              <p className="text-2xl sm:text-4xl font-black text-slate-400">—</p>
            ) : (
              <p className="text-2xl sm:text-4xl font-black text-[#3B00FF]">
                {summary ? summary.totalApplications : 0}
              </p>
            )}
          </div>

          {/* Card 2: INTERVIEWS */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs space-y-2">
            <span className="text-[10px] sm:text-xs font-black text-indigo-900/60 uppercase tracking-wider">
              Interviews
            </span>
            {isLoading ? (
              <div className="h-8 w-16 bg-slate-200 animate-pulse rounded-lg" />
            ) : summaryError ? (
              <p className="text-2xl sm:text-4xl font-black text-slate-400">—</p>
            ) : (
              <p className="text-2xl sm:text-4xl font-black text-emerald-600">
                {summary ? summary.interviewsCount : 0}
              </p>
            )}
          </div>

          {/* Card 3: SELECTED */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs space-y-2">
            <span className="text-[10px] sm:text-xs font-black text-indigo-900/60 uppercase tracking-wider">
              Selected
            </span>
            {isLoading ? (
              <div className="h-8 w-16 bg-slate-200 animate-pulse rounded-lg" />
            ) : summaryError ? (
              <p className="text-2xl sm:text-4xl font-black text-slate-400">—</p>
            ) : (
              <p className="text-2xl sm:text-4xl font-black text-[#3B00FF]">
                {summary ? (summary.selectedCount !== undefined ? summary.selectedCount : summary.offersCount) : 0}
              </p>
            )}
          </div>

          {/* Card 4: REJECTED */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs space-y-2">
            <span className="text-[10px] sm:text-xs font-black text-indigo-900/60 uppercase tracking-wider">
              Rejected
            </span>
            {isLoading ? (
              <div className="h-8 w-16 bg-slate-200 animate-pulse rounded-lg" />
            ) : summaryError ? (
              <p className="text-2xl sm:text-4xl font-black text-slate-400">—</p>
            ) : (
              <p className="text-2xl sm:text-4xl font-black text-rose-500">
                {summary ? summary.rejectedCount : 0}
              </p>
            )}
          </div>

        </div>

        {/* --- RESPONSIVE FILTER BAR & SEARCH (All Devices) --- */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-2xs flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-3">
          {/* Status Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 lg:pb-0 lg:flex-wrap scrollbar-none">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'APPLIED', label: 'Applied' },
              { id: 'UNDER_REVIEW', label: 'Under Review' },
              { id: 'SHORTLISTED', label: 'Shortlisted' },
              { id: 'INTERVIEW', label: 'Interview' },
              { id: 'SELECTED', label: 'Selected' },
              { id: 'REJECTED', label: 'Rejected' },
              { id: 'WITHDRAWN', label: 'Withdrawn' }
            ].map((pill) => {
              const isActive = statusFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(pill.id);
                    if (activeTab !== 'all') setActiveTab('all');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#3B00FF] text-white shadow-xs shadow-[#3B00FF]/25'
                      : 'bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-[#3B00FF] border border-slate-200/80'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative w-full lg:w-72 shrink-0 lg:ml-auto">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search role or company..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:border-[#3B00FF] focus:bg-white focus:outline-none transition-colors min-h-[38px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* --- APPLICATIONS LIST / GRID --- */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-48 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 rounded-3xl bg-white border border-red-200 shadow-sm text-center space-y-4 max-w-md mx-auto my-8">
            <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
            <h3 className="text-base font-extrabold text-slate-900">We couldn't load your applications</h3>
            <p className="text-xs font-semibold text-slate-500">{error}</p>
            <button
              type="button"
              onClick={loadApplicationsData}
              className="px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-[#3000E0] mx-auto cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="p-8 sm:p-12 rounded-3xl bg-white border border-slate-200 text-center space-y-4 max-w-lg mx-auto my-8 shadow-2xs">
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-[#3B00FF] flex items-center justify-center mx-auto">
              <FolderKanban className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                {applications.length === 0 ? 'No applications yet' : 'No matching applications'}
              </h3>
              <p className="text-xs font-semibold text-slate-500">
                {applications.length === 0
                  ? 'Jobs you apply for will appear here so you can track your application status.'
                  : 'Try clearing or changing your selected status filter or search query.'}
              </p>
            </div>
            {applications.length === 0 ? (
              <Link
                to="/candidate/jobs"
                className="inline-block px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold shadow-md shadow-[#3B00FF]/20 cursor-pointer"
              >
                Browse Jobs
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setSearchQuery('');
                }}
                className="inline-block px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold shadow-md shadow-[#3B00FF]/20 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          /* Applications Cards Grid: 3 cols on Desktop (Image 1), 1 col on Mobile (Image 3) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredApplications.map((app) => {
              // Once the employer has decided (selected / rejected / hired), the interview box is old news.
              const isInterview = !['WITHDRAWN', 'SELECTED', 'ACCEPTED', 'HIRED', 'OFFER_ACCEPTED', 'REJECTED'].includes(app.status)
                && (['INTERVIEW', 'INTERVIEW_SCHEDULED'].includes(app.status) || Boolean(app.interview));
              const isHired = ['HIRED', 'OFFER_ACCEPTED'].includes(app.status);
              // A waiting offer is answered with Accept or Decline instead.
              const canWithdraw = WITHDRAWABLE.includes(app.status) && engagement[String(app.id)]?.offer?.status !== 'PENDING';

              return (
                <div
                  key={app.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 transition-all duration-200 hover:shadow-md hover:border-[#3B00FF]/40 flex flex-col justify-between select-none font-sans space-y-4"
                >
                  {/* Top Row: Title + Status Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <h3 title={app.jobTitle} className="text-base font-black text-slate-900 leading-snug truncate">
                        {app.jobTitle}
                      </h3>
                      {app.jobId ? (
                        <Link
                          to={`/candidate/jobs/${app.jobId}`}
                          className="text-xs font-bold text-slate-600 hover:text-[#3B00FF] hover:underline flex items-center gap-1.5 truncate w-fit transition-colors"
                        >
                          {app.companyLogo ? (
                            <img src={app.companyLogo} alt={app.companyName} className="h-4 w-4 rounded-full object-cover shrink-0 border border-slate-200" />
                          ) : (
                            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          )}
                          <span title={app.companyName} className="truncate">{app.companyName}</span>
                        </Link>
                      ) : (
                        <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5 truncate">
                          <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span title={app.companyName} className="truncate">{app.companyName}</span>
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 pt-0.5 flex flex-col items-end gap-1">
                      {renderStatusBadge(app.status)}
                      {app.applicationType === 'AI_COPILOT' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[9px] font-black text-amber-700">
                          ✨ AI Copilot
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Interview Special Callout Card OR Live Application Stage Tracker */}
                  {isInterview ? (
                    <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[#3B00FF]">
                          <Video className="h-4 w-4 shrink-0" />
                          <span className="text-xs font-black">
                            {app.interview?.status === 'NO_SHOW'
                              ? 'Interview Missed'
                              : app.interview?.isPast || app.interview?.status === 'COMPLETED' ? 'Interview Completed' : 'Interview Scheduled'}
                          </span>
                        </div>
                        {app.interview?.isPast || app.interview?.status === 'COMPLETED' ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-600">Ended</span>
                        ) : null}
                      </div>
                      <p className="text-[11px] font-bold text-slate-600">
                        {app.interview?.scheduledAtFormatted || 'Scheduled'}
                      </p>
                      {app.interview?.isPast || app.interview?.status === 'COMPLETED' ? (
                        <button
                          type="button"
                          onClick={() => navigate('/candidate/interviews')}
                          className="w-full py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer border border-slate-200 shadow-2xs flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          <span>View Interview Details</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate('/candidate/interviews')}
                          className="w-full py-2 rounded-lg bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] transition-colors cursor-pointer"
                        >
                          {['IN_PERSON', 'PHONE'].includes(app.interview?.mode) ? 'View Interview Details' : 'Join Meeting'}
                        </button>
                      )}
                    </div>
                  ) : (() => {
                    const tracker = getStageTrackerInfo(app);
                    return (
                      <div className={`p-3.5 rounded-xl border space-y-2.5 ${
                        tracker.isRejected
                          ? 'bg-rose-50/60 border-rose-100'
                          : tracker.isSelected
                            ? 'bg-emerald-50/60 border-emerald-100'
                            : 'bg-slate-50/80 border-slate-200/80'
                      }`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className={`flex items-center gap-1.5 text-xs font-black ${
                            tracker.isRejected
                              ? 'text-rose-700'
                              : tracker.isSelected
                                ? 'text-emerald-700'
                                : 'text-slate-800'
                          }`}>
                            {tracker.isSelected ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            ) : tracker.isRejected ? (
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <Clock className="h-3.5 w-3.5 text-[#3B00FF] shrink-0" />
                            )}
                            <span>{tracker.title}</span>
                          </div>
                          <span className="text-[10px] font-extrabold text-slate-400 shrink-0">
                            Step {tracker.activeIndex + 1}/{tracker.steps.length}
                          </span>
                        </div>

                        {/* 4-Step Visual Progress Bar */}
                        <div className="grid grid-cols-4 gap-1.5">
                          {tracker.steps.map((stepLabel, idx) => {
                            const filled = idx <= tracker.activeIndex;
                            return (
                              <div key={stepLabel} className="space-y-1">
                                <div className={`h-1.5 rounded-full transition-colors ${
                                  !filled
                                    ? 'bg-slate-200'
                                    : tracker.isRejected
                                      ? 'bg-rose-500'
                                      : tracker.isSelected
                                        ? 'bg-emerald-500'
                                        : 'bg-[#3B00FF]'
                                }`} />
                                <span title={stepLabel} className={`block text-[9px] font-bold truncate ${
                                  filled ? 'text-slate-700' : 'text-slate-400'
                                }`}>
                                  {stepLabel}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <p className="text-[11px] font-medium text-slate-600 leading-snug line-clamp-2">
                          {tracker.subtitle}
                        </p>
                      </div>
                    );
                  })()}

                  {app.jobClosed && ['APPLIED', 'UNDER_REVIEW', 'VIEWED', 'SHORTLISTED', 'INTERVIEW'].includes(String(app.status).toUpperCase()) && (
                    <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                      <span>This job is now closed to new applications. Your application stays here, and any update from the employer will show on this card.</span>
                    </div>
                  )}

                  {engagement[String(app.id)] && app.status !== 'WITHDRAWN' && (
                    <ApplicationEngagement application={app} info={engagement[String(app.id)]} onChanged={refreshEngagement} />
                  )}

                  {/* Applied Date & View Details Link */}
                  <div className="pt-3 border-t border-slate-150 flex items-center justify-between text-xs">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Applied</span>
                      <span className="font-extrabold text-slate-700">
                        {app.appliedAtFormatted.replace(/^Applied /, '')}
                      </span>
                    </div>

                    {isHired ? (
                      <div className="text-right">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Status</span>
                        <span className="font-black text-emerald-600 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Offer Accepted</span>
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-4 whitespace-nowrap">
                        {canWithdraw && (
                          <button
                            type="button"
                            disabled={withdrawingId === app.id}
                            onClick={() => handleWithdraw(app)}
                            className="text-xs font-extrabold text-rose-600 hover:underline cursor-pointer disabled:opacity-50"
                          >
                            {withdrawingId === app.id ? 'Please wait...' : (app.status === 'SELECTED' ? 'Decline selection' : 'Withdraw')}
                          </button>
                        )}
                        <Link
                          to={`/candidate/jobs/${app.jobId}`}
                          className="text-xs font-extrabold text-[#3B00FF] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <span>View Details</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </CandidateLayout>
  );
}
