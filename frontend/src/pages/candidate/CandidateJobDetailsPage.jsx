import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import CandidateLayout from '../../components/candidate/layout/CandidateLayout';
import ResumeRequiredModal from '../../components/candidate/jobs/ResumeRequiredModal';
import ProfileCompletionRequiredModal from '../../components/candidate/jobs/ProfileCompletionRequiredModal';
import JobResumeMatch from '../../components/candidate/jobs/JobResumeMatch';
import SimilarJobs from '../../components/candidate/jobs/SimilarJobs';
import ApplyReadinessModal from '../../components/candidate/jobs/ApplyReadinessModal';
import { getApplyConcerns, markApplyNudgeSeen } from '../../services/candidate/applyReadiness';
import { getCandidateJobDetails, toggleSavedCandidateJob, applyCandidateJob, getSimilarJobs } from '../../services/candidate/candidateJobsService';
import { getCandidateResumes } from '../../services/candidate/candidateApplicationsService';
import { 
  ArrowLeft, 
  ArrowRight,
  MapPin, 
  DollarSign, 
  Briefcase, 
  Clock, 
  Bookmark, 
  Zap, 
  CheckCircle2, 
  AlertCircle,
  Building2,
  Globe,
  Mail,
  Phone,
  ShieldCheck,
  Users,
  GraduationCap,
  CalendarDays
} from 'lucide-react';
import { formatExperience } from '../../utils/jobDisplay';
import { showAlert } from '../../utils/dialog';

export default function CandidateJobDetailsPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [job, setJob] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [showResumeRequiredModal, setShowResumeRequiredModal] = useState(false);
  const [showProfileCompletionModal, setShowProfileCompletionModal] = useState(false);
  const [currentProfileCompletion, setCurrentProfileCompletion] = useState(40);
  const [applyConcerns, setApplyConcerns] = useState([]);
  const [relatedFor, setRelatedFor] = useState({ jobId: null, similar: [], companyJobs: [] });
  // The candidate's saved resumes, so the match (and the application) can use any of them.
  const [resumeChoices, setResumeChoices] = useState([]);

  useEffect(() => {
    let isMounted = true;
    window.scrollTo({ top: 0 });
    async function loadJob() {
      setIsLoading(true);
      setError(null);
      try {
        const chosen = searchParams.get('resumeId') || sessionStorage.getItem('active_apply_resume_id');
        const data = await getCandidateJobDetails(jobId, { countView: true, resumeId: chosen });
        if (isMounted) {
          if (!data) {
            setError('This job posting is no longer available or was removed.');
          } else {
            setJob(data);
          }
        }
      } catch (err) {
        console.error('Failed to load job details:', err);
        if (isMounted) setError('Unable to load job details. Please try again.');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadJob();
    return () => { isMounted = false; };
    // Reloads only when the job changes, not when the resume picker changes the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);

  useEffect(() => {
    let isMounted = true;
    getCandidateResumes()
      .then((list) => { if (isMounted) setResumeChoices((list || []).filter((r) => !r.isLocal)); })
      .catch(() => {});
    return () => { isMounted = false; };
  }, []);

  // Pick another resume: score that one, and use it when applying.
  const handleSelectResume = async (resumeId) => {
    sessionStorage.setItem('active_apply_resume_id', String(resumeId));
    const data = await getCandidateJobDetails(jobId, { resumeId });
    if (data) setJob((prev) => (prev ? { ...prev, match: data.match } : prev));
  };

  useEffect(() => {
    let isMounted = true;
    getSimilarJobs(jobId).then((data) => { if (isMounted) setRelatedFor({ jobId: String(jobId), ...data }); });
    return () => { isMounted = false; };
  }, [jobId]);

  // Lists from an earlier job are not shown while the next job's lists load.
  const related = relatedFor.jobId === String(jobId) ? relatedFor : { similar: [], companyJobs: [] };

  const handleToggleSave = async () => {
    if (!job || isSaving) return;
    setIsSaving(true);
    try {
      const res = await toggleSavedCandidateJob(job.id);
      setJob(prev => ({ ...prev, isSaved: res.isSaved }));
    } catch (err) {
      console.error('Failed to save job:', err);
      showAlert(err?.message || 'Could not update your saved jobs. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApply = async (skipNudge = false) => {
    if (!job || job.hasApplied || job.isExpired || isApplying) return;

    // Per PRD Section 7, 9, 23 & 24: Profile completion is NOT required to apply for jobs.
    // Professional jobs require a resume; Simple Local jobs do not require a resume.
    const isSimpleLocal = job.applicationType === 'SIMPLE_LOCAL';
    if (!isSimpleLocal) {
      try {
        const resumes = await getCandidateResumes();
        if (!resumes || resumes.length === 0) {
          setShowResumeRequiredModal(true);
          return;
        }
      } catch (err) {
        console.warn('Resume check warning:', err);
      }
      if (!skipNudge) {
        const concerns = await getApplyConcerns();
        if (concerns.length > 0) {
          setApplyConcerns(concerns);
          return;
        }
      }
    }

    setIsApplying(true);
    try {
      const activeResumeId = searchParams.get('resumeId') || sessionStorage.getItem('active_apply_resume_id');
      const res = await applyCandidateJob(job.id, {
        jobTitle: job.title,
        resumeId: activeResumeId ? Number(activeResumeId) : undefined,
        company: job.company || job.companyName,
        companyName: job.company || job.companyName,
        location: job.location,
        workMode: job.workMode,
        salary: job.salary,
        applicationType: job.applicationType || 'PROFILE_RESUME'
      });
      if (res && res.requireResume) {
        setShowResumeRequiredModal(true);
        return;
      }
      if (res && res.success) {
        setJob(prev => ({ ...prev, hasApplied: true }));
      } else if (res && res.message) {
        showAlert(res.message);
      }
    } catch (err) {
      console.error('Failed to apply:', err);
      showAlert(err?.message || 'Could not submit your application. Please try again.');
    } finally {
      setIsApplying(false);
    }
  };

  // Only what the employer entered; never a made-up figure.
  const formatSalary = () => {
    if (!job || (!job.salaryMin && !job.salaryMax)) return 'Not disclosed';
    return job.salary;
  };

  const getResponsibilitiesList = () => {
    if (!job) return [];
    let items = [];
    if (Array.isArray(job.responsibilities) && job.responsibilities.length > 0) {
      items = job.responsibilities;
    } else if (typeof job.responsibilities === 'string' && job.responsibilities.trim()) {
      items = job.responsibilities.split('\n');
    } else if (Array.isArray(job.responsibilitiesList) && job.responsibilitiesList.length > 0) {
      items = job.responsibilitiesList;
    } else if (Array.isArray(job.requirements) && job.requirements.length > 0) {
      items = job.requirements;
    } else if (typeof job.requirements === 'string' && job.requirements.trim()) {
      items = job.requirements.split('\n');
    }

    return items
      .map(item => typeof item === 'string' ? item.replace(/^[•\-\*\d\.]+\s*/, '').trim() : String(item || '').trim())
      .filter(Boolean);
  };

  if (isLoading) {
    return (
      <CandidateLayout>
        <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
          <div className="h-12 w-12 rounded-full border-4 border-[#3B00FF] border-t-transparent animate-spin" />
          <span className="text-xs font-black text-slate-500">Loading job details...</span>
        </div>
      </CandidateLayout>
    );
  }

  if (error || !job) {
    return (
      <CandidateLayout>
        <div className="p-8 rounded-3xl bg-white border border-red-200 shadow-sm text-center space-y-4 max-w-md mx-auto my-12 font-sans">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h2 className="text-base font-extrabold text-slate-900">Job Unavailable</h2>
          <p className="text-xs font-semibold text-slate-500">{error || "We couldn't find this job."}</p>
          <Link
            to="/candidate/jobs"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Jobs</span>
          </Link>
        </div>
      </CandidateLayout>
    );
  }

  return (
    <CandidateLayout>
      <div className="space-y-6 sm:space-y-8 animate-fadeIn font-sans pb-12 max-w-4xl mx-auto">
        
        {/* Back Navigation Bar */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/candidate/jobs')}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Jobs</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSave}
              disabled={isSaving}
              aria-label={job.isSaved ? "Remove saved job" : "Save job"}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                job.isSaved
                  ? 'bg-indigo-50 border-[#3B00FF] text-[#3B00FF]'
                  : 'border-slate-200 text-slate-500 hover:text-[#3B00FF]'
              }`}
            >
              <Bookmark className={`h-4.5 w-4.5 ${job.isSaved ? 'fill-[#3B00FF]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Header Job Info Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
          {job.status === 'PENDING_REVIEW' ? (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold">
              <Clock className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-black text-blue-900 text-sm">Under Moderation Review</p>
                <p className="mt-0.5 text-blue-800">
                  This job posting is currently being reviewed by our moderation team. Applications will open immediately once approved.
                </p>
              </div>
            </div>
          ) : job.isExpired ? (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-black text-amber-900 text-sm">Applications Closed for this Position</p>
                <p className="mt-0.5 text-amber-800">
                  The application deadline for this job was {job.applicationDeadline || job.deadline || 'reached'}. New applications are no longer being accepted.
                </p>
              </div>
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 rounded-full bg-white border-2 border-black flex items-center justify-center text-slate-900 font-black text-2xl shrink-0 overflow-hidden shadow-xs">
                {job.companyLogo ? (
                  <img src={job.companyLogo} alt={job.company} className="h-full w-full object-cover rounded-full" />
                ) : (
                  <span>{job.companyInitials || (job.company ? job.company.charAt(0).toUpperCase() : 'E')}</span>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {job.title}
                  </h1>
                  {job.status === 'PENDING_REVIEW' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200">
                      Pending Review
                    </span>
                  ) : job.isExpired ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
                      Expired
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs sm:text-sm font-extrabold text-[#3B00FF]">
                    {job.company}
                  </p>
                  {job.companyProfile?.isVerified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black">
                      <ShieldCheck className="h-3 w-3" />
                      <span>Verified Company</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {job.hasApplied ? (
              <div className="flex items-center gap-2.5">
                <div className="px-5 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 select-none shadow-2xs min-h-[44px]">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Applied</span>
                </div>
                <Link
                  to="/candidate/applications"
                  className="px-4 py-2.5 rounded-xl text-xs font-black text-[#3B00FF] bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors flex items-center gap-1.5 min-h-[44px]"
                >
                  <span>Track Status</span>
                </Link>
              </div>
            ) : job.status === 'PENDING_REVIEW' ? (
              <div className="flex items-center gap-2.5">
                <div className="px-5 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 bg-blue-50 text-blue-700 border border-blue-200 select-none shadow-2xs min-h-[44px] cursor-not-allowed">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span>Under Review</span>
                </div>
              </div>
            ) : job.isExpired ? (
              <div className="flex items-center gap-2.5">
                <div className="px-5 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 bg-slate-100 text-slate-500 border border-slate-300 select-none shadow-2xs min-h-[44px] cursor-not-allowed">
                  <Clock className="h-4 w-4 text-slate-400" />
                  <span>Deadline Passed</span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleApply()}
                disabled={isApplying}
                className="px-6 py-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all shadow-md bg-[#3B00FF] hover:bg-[#3000E0] text-white cursor-pointer active:scale-98 shadow-[#3B00FF]/25 min-h-[44px]"
              >
                <Zap className="h-4 w-4 fill-white text-white" />
                <span>{isApplying ? 'Submitting...' : 'Apply Now'}</span>
              </button>
            )}
          </div>

          {/* Quick Meta Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-150">
            <div className="space-y-0.5">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Location</span>
              <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                <span>{job.location}</span>
              </p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Salary</span>
              <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                <span>{formatSalary()}</span>
              </p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Work Mode</span>
              <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                <span>{job.workMode || 'Full-Time'}</span>
              </p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Experience</span>
              <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                <span>{formatExperience(job.experienceMin, job.experienceMax)}</span>
              </p>
            </div>

            {job.employmentType ? (
              <div className="space-y-0.5">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Job Type</span>
                <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                  <span>{job.employmentType}</span>
                </p>
              </div>
            ) : null}

            {job.openings ? (
              <div className="space-y-0.5">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Openings</span>
                <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  <span>{job.openings}</span>
                </p>
              </div>
            ) : null}

            {job.educationRequirement ? (
              <div className="space-y-0.5">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Education</span>
                <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                  <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                  <span>{job.educationRequirement}</span>
                </p>
              </div>
            ) : null}

            {job.applicationDeadline ? (
              <div className="space-y-0.5">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Apply By</span>
                <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                  <span>{new Date(`${job.applicationDeadline}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* How the candidate's own resume fits this job */}
        {!job.isExpired && job.status !== 'PENDING_REVIEW' && <JobResumeMatch match={job.match} resumes={resumeChoices} onSelectResume={handleSelectResume} />}

        {/* Detailed Sections */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
          {/* Description */}
          <div className="space-y-2">
            <h3 className="text-base font-black text-slate-900">Job Description</h3>
            <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed whitespace-pre-line">
              {job.description}
            </p>
          </div>

          {/* Key Responsibilities */}
          {(() => {
            const responsibilitiesList = getResponsibilitiesList();
            if (!responsibilitiesList || responsibilitiesList.length === 0) return null;
            return (
              <div className="space-y-3 pt-4 border-t border-slate-150">
                <h3 className="text-base font-black text-slate-900">Key Responsibilities</h3>
                <ul className="list-disc pl-5 text-xs sm:text-sm font-semibold text-slate-600 space-y-2">
                  {responsibilitiesList.map((resp, idx) => (
                    <li key={idx} className="leading-relaxed">{resp}</li>
                  ))}
                </ul>
              </div>
            );
          })()}

          {/* Requirements */}
          {job.requirements && job.requirements.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-slate-150">
              <h3 className="text-base font-black text-slate-900">Requirements</h3>
              <ul className="list-disc pl-5 text-xs sm:text-sm font-semibold text-slate-600 space-y-1.5">
                {job.requirements.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Benefits & Perks */}
          {job.benefits && job.benefits.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-slate-150">
              <h3 className="text-base font-black text-slate-900">Benefits &amp; Perks</h3>
              <div className="flex flex-wrap gap-2 pt-1">
                {job.benefits.map((benefit, idx) => (
                  <span key={idx} className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-black">
                    {benefit}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Required Skills */}
          {job.skills && job.skills.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-slate-150">
              <h3 className="text-base font-black text-slate-900">Required Skills</h3>
              <div className="flex flex-wrap gap-2 pt-1">
                {job.skills.map((skill, idx) => (
                  <span key={idx} className="px-3 py-1.5 rounded-xl bg-indigo-50 text-[#3B00FF] text-xs font-black">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Company Profile Card (Live HR Company Profile) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-150 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-50 text-[#3B00FF]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Company Profile</h3>
                <p className="text-[11px] font-semibold text-slate-400">About the hiring organization</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {job.companyProfile?.isVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Verified Company</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-white border-2 border-slate-900 flex items-center justify-center text-slate-900 font-black text-xl shrink-0 overflow-hidden shadow-2xs">
              {job.companyProfile?.logo || job.companyLogo ? (
                <img src={job.companyProfile?.logo || job.companyLogo} alt={job.company} className="h-full w-full object-cover rounded-full" />
              ) : (
                <span>{job.companyProfile?.initials || job.companyInitials || (job.company ? job.company.charAt(0).toUpperCase() : 'E')}</span>
              )}
            </div>
            <div className="space-y-1 min-w-0">
              <h4 className="text-base font-black text-slate-900">{job.companyProfile?.name || job.company}</h4>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-500">
                {(job.companyProfile?.location || job.location) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>{job.companyProfile?.location || job.location}</span>
                  </span>
                )}
                {job.companyProfile?.industry && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                    <span>{job.companyProfile.industry}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {job.companyProfile?.id && (
            <Link
              to={`/candidate/companies/${job.companyProfile.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-black text-[#3B00FF] hover:underline"
            >
              <span>View company page and all open jobs</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}

          {job.companyProfile?.description && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">About Us</span>
              <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed whitespace-pre-line">
                {job.companyProfile.description}
              </p>
            </div>
          )}

          {(job.companyProfile?.email || job.companyProfile?.phone || job.companyProfile?.website) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
              {job.companyProfile.email && (
                <a
                  href={`mailto:${job.companyProfile.email}`}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#3B00FF]/40 flex items-center gap-2.5 text-xs font-bold text-slate-700 hover:text-[#3B00FF] transition-colors min-w-0"
                >
                  <Mail className="h-4 w-4 text-[#3B00FF] shrink-0" />
                  <span className="truncate">{job.companyProfile.email}</span>
                </a>
              )}
              {job.companyProfile.phone && (
                <a
                  href={`tel:${job.companyProfile.phone}`}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#3B00FF]/40 flex items-center gap-2.5 text-xs font-bold text-slate-700 hover:text-[#3B00FF] transition-colors min-w-0"
                >
                  <Phone className="h-4 w-4 text-[#3B00FF] shrink-0" />
                  <span className="truncate">{job.companyProfile.phone}</span>
                </a>
              )}
              {job.companyProfile.website && (
                <a
                  href={job.companyProfile.website.startsWith('http') ? job.companyProfile.website : `https://${job.companyProfile.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#3B00FF]/40 flex items-center gap-2.5 text-xs font-bold text-[#3B00FF] hover:underline transition-colors min-w-0"
                >
                  <Globe className="h-4 w-4 shrink-0" />
                  <span className="truncate">{job.companyProfile.website}</span>
                </a>
              )}
            </div>
          )}
        </div>

        <SimilarJobs
          title="Similar jobs"
          subtitle="Open jobs with skills or a field like this one"
          jobs={related.similar}
        />
        <SimilarJobs
          title={`More jobs at ${job.companyProfile?.name || job.company}`}
          subtitle="Other positions this employer is hiring for"
          jobs={related.companyJobs}
        />

      </div>

      <ApplyReadinessModal
        concerns={applyConcerns}
        job={job}
        onClose={() => setApplyConcerns([])}
        onApplyAnyway={() => {
          markApplyNudgeSeen();
          setApplyConcerns([]);
          handleApply(true);
        }}
      />

      {/* Resume Required Centered Modal */}
      <ResumeRequiredModal
        isOpen={showResumeRequiredModal}
        onClose={() => setShowResumeRequiredModal(false)}
        job={job}
      />

      {/* Profile Completion Required Centered Modal */}
      <ProfileCompletionRequiredModal
        isOpen={showProfileCompletionModal}
        onClose={() => setShowProfileCompletionModal(false)}
        job={job}
        currentCompletion={currentProfileCompletion}
      />
    </CandidateLayout>
  );
}
