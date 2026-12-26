import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import CandidateLayout from '../../components/candidate/layout/CandidateLayout';
import { useCandidateUser } from '../../context/CandidateUserContext';
import {
  getCandidateInterviews,
  getInterviewJoinAccess,
  requestInterviewReschedule,
  calculateCountdown,
  getPreparationChecklist,
  setPreparationItem,
  togglePreparationItem,
  getInterviewNotes,
  saveInterviewNotes
} from '../../services/candidate/candidateInterviewsService';
import {
  ArrowLeft,
  Calendar,
  Video,
  MapPin,
  Clock,
  Building2,
  Timer,
  AlertCircle,
  RotateCcw,
  X,
  Sparkles,
  Check,
  CheckCircle2,
  FileText,
  Mic,
  Phone,
  Wifi,
  MonitorCheck,
  ExternalLink
} from 'lucide-react';
import ClockTimePicker from '../../components/shared/ClockTimePicker';

const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

// The time picker shows this until another time is chosen, so it is also what gets sent.
const DEFAULT_TIME = '11:00 AM';
const EMPTY_RESCHEDULE = { preferredDate: '', preferredTime: DEFAULT_TIME, reason: '', notes: '' };

const isUpcoming = (i) => !i.isPast && i.status !== 'COMPLETED' && i.status !== 'CANCELLED';

// Past sessions that did not simply finish keep their own label.
const ENDED_DIFFERENTLY = ['CANCELLED', 'NO_SHOW'];

// A popup closes when the press starts on the dark area around it, not on the popup itself.
const onOutside = (close) => (e) => { if (e.target === e.currentTarget) close(); };

export default function CandidateInterviewsPage() {
  const navigate = useNavigate();
  const { profile } = useCandidateUser();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [interviews, setInterviews] = useState([]);
  // Soonest first, so the first one is the next session.
  const upcoming = useMemo(
    () => interviews.filter(isUpcoming).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)),
    [interviews]
  );
  // Finished and cancelled interviews, newest first as the server sends them.
  const past = useMemo(() => interviews.filter((i) => !isUpcoming(i)), [interviews]);
  const nextInterview = upcoming[0] || null;

  // Live countdown ticker
  const [countdownText, setCountdownText] = useState('');

  // Preparation checklist initialized lazily
  const [prepChecklist, setPrepChecklist] = useState(() => getPreparationChecklist());

  // Reschedule Modal state
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState(EMPTY_RESCHEDULE);
  const [isSubmittingReschedule, setIsSubmittingReschedule] = useState(false);
  const [rescheduleSuccessMsg, setRescheduleSuccessMsg] = useState('');
  const [rescheduleErrorMsg, setRescheduleErrorMsg] = useState('');

  // System Check Modal state
  const [systemCheckModalOpen, setSystemCheckModalOpen] = useState(false);
  const [systemCheckRunning, setSystemCheckRunning] = useState(false);
  const [systemCheckResults, setSystemCheckResults] = useState({
    network: { status: 'pending', label: 'Checking connection...' },
    browser: { status: 'pending', label: 'Checking browser media support...' },
    media: { status: 'pending', label: 'Checking camera & microphone...' }
  });

  // Review Notes Modal state
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSavedMsg, setNotesSavedMsg] = useState('');

  // Toast notification
  const [toastMessage, setToastMessage] = useState('');

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // Escape closes whichever popup is open.
  useEffect(() => {
    if (!rescheduleModalOpen && !systemCheckModalOpen && !notesModalOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setRescheduleModalOpen(false);
      setSystemCheckModalOpen(false);
      setNotesModalOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [rescheduleModalOpen, systemCheckModalOpen, notesModalOpen]);

  const loadInterviewsData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getCandidateInterviews();
      setInterviews(res.interviews);
    } catch (err) {
      console.error('Failed to load candidate interviews:', err);
      setError("We couldn't load your interviews. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    getCandidateInterviews()
      .then((res) => { if (isMounted) setInterviews(res.interviews); })
      .catch((err) => {
        console.error('Failed to load candidate interviews:', err);
        if (isMounted) setError("We couldn't load your interviews. Please try again.");
      })
      .finally(() => { if (isMounted) setIsLoading(false); });
    return () => { isMounted = false; };
  }, []);

  // Live countdown timer interval
  useEffect(() => {
    const startsAt = nextInterview?.startsAt;
    if (!startsAt) {
      return;
    }

    const updateTimer = () => {
      const res = calculateCountdown(startsAt);
      const text = typeof res === 'object' && res !== null 
        ? (res.formattedCountdown || (res.isPast ? 'Live Now / In Progress' : 'Starting soon')) 
        : String(res || 'Starting soon');
      setCountdownText(text);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 30000);
    return () => clearInterval(interval);
  }, [nextInterview?.startsAt]);

  // Action: Join Meeting
  const handleJoinMeeting = async (interview) => {
    const meetUrl = interview.meetingLink || interview.joinUrl;
    if (meetUrl && meetUrl !== '#') {
      window.open(meetUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    try {
      const res = await getInterviewJoinAccess(interview.id);
      if (res && res.joinUrl && res.joinUrl !== '#') {
        window.open(res.joinUrl, '_blank', 'noopener,noreferrer');
      } else {
        triggerToast(res?.message || 'Meeting URL is not available yet.');
      }
    } catch {
      triggerToast('Failed to retrieve join access. Please try again.');
    }
  };

  // Action: View Map for In-Person Interview
  const handleViewMap = (interview) => {
    const address = interview.location?.address;
    if (!address) {
      triggerToast('Location details will be shared by the recruiter.');
      return;
    }
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    window.open(mapsUrl, '_blank', 'noopener,noreferrer');
  };

  // Action: Open Reschedule Modal
  const handleOpenReschedule = (interview) => {
    setRescheduleTarget(interview);
    setRescheduleForm(EMPTY_RESCHEDULE);
    setRescheduleSuccessMsg('');
    setRescheduleErrorMsg('');
    setRescheduleModalOpen(true);
  };

  // Action: Submit Reschedule Request
  const handleSubmitReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;

    setIsSubmittingReschedule(true);
    setRescheduleErrorMsg('');
    setRescheduleSuccessMsg('');

    try {
      const res = await requestInterviewReschedule(rescheduleTarget.id, rescheduleForm);
      if (res.success) {
        setRescheduleSuccessMsg('Reschedule request submitted successfully!');
        triggerToast('Reschedule request sent to recruiter.');
        setTimeout(() => {
          setRescheduleModalOpen(false);
          loadInterviewsData();
        }, 1200);
      } else {
        setRescheduleErrorMsg(res.message || 'Failed to submit reschedule request.');
      }
    } catch (err) {
      console.error('Error submitting reschedule:', err);
      setRescheduleErrorMsg('Network error. Please try again.');
    } finally {
      setIsSubmittingReschedule(false);
    }
  };

  // Toggle Preparation Checklist items
  const handleTogglePrep = (key) => {
    const updated = togglePreparationItem(key);
    setPrepChecklist(updated);
  };

  // Run browser/network/media diagnostics for System Check
  const runSystemCheck = async () => {
    setSystemCheckRunning(true);
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const hasMediaDevices = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

    setSystemCheckResults({
      network: {
        status: online ? 'pass' : 'fail',
        label: online ? 'Online & connected' : 'Offline — check internet connection'
      },
      browser: {
        status: hasMediaDevices ? 'pass' : 'warn',
        label: hasMediaDevices ? 'WebRTC audio/video supported' : 'Media API unavailable in this browser context'
      },
      media: {
        status: 'pending',
        label: 'Requesting camera & microphone permission...'
      }
    });

    if (!hasMediaDevices) {
      setSystemCheckResults((prev) => ({
        ...prev,
        media: { status: 'warn', label: 'Grant camera/mic access in your meeting tab before joining' }
      }));
      setSystemCheckRunning(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      stream.getTracks().forEach((t) => t.stop());
      setSystemCheckResults((prev) => ({
        ...prev,
        media: { status: 'pass', label: 'Camera & microphone ready' }
      }));
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioOnly.getTracks().forEach((t) => t.stop());
        setSystemCheckResults((prev) => ({
          ...prev,
          media: { status: 'warn', label: 'Microphone ready (camera unavailable or blocked)' }
        }));
      } catch {
        setSystemCheckResults((prev) => ({
          ...prev,
          media: { status: 'warn', label: 'Permission denied or no device detected — allow mic/cam in browser settings' }
        }));
      }
    } finally {
      setSystemCheckRunning(false);
    }
  };

  const handleOpenSystemCheck = () => {
    setSystemCheckModalOpen(true);
    runSystemCheck();
  };

  const handleCompleteSystemCheck = () => {
    const updated = setPreparationItem('systemCheckCompleted', true);
    setPrepChecklist(updated);
    setSystemCheckModalOpen(false);
  };

  const handleOpenNotesModal = () => {
    const existing = getInterviewNotes(nextInterview?.id);
    setNotesDraft(existing);
    setNotesSavedMsg('');
    setNotesModalOpen(true);
  };

  const handleSaveNotes = (e) => {
    e.preventDefault();
    saveInterviewNotes(nextInterview?.id, notesDraft);
    const updated = setPreparationItem('reviewNotesPrepared', true);
    setPrepChecklist(updated);
    setNotesSavedMsg('Notes saved & marked as prepared.');
    setTimeout(() => {
      setNotesModalOpen(false);
      setNotesSavedMsg('');
    }, 600);
  };

  // An outside click must not throw away something the candidate has filled in.
  const closeRescheduleOutside = () => {
    const { preferredDate, preferredTime, reason } = rescheduleForm;
    if (!preferredDate && !reason && preferredTime === DEFAULT_TIME) setRescheduleModalOpen(false);
  };
  const closeNotesOutside = () => {
    if (notesDraft === getInterviewNotes(nextInterview?.id)) setNotesModalOpen(false);
  };

  const firstName = profile?.firstName || 'Candidate';
  const userAvatar = profile?.avatarUrl;

  return (
    <CandidateLayout>
      <div className="space-y-6 sm:space-y-8 animate-fadeIn font-sans pb-12">
        
        {/* --- TOAST NOTIFICATION --- */}
        {toastMessage && (
          <div className="fixed top-5 right-5 z-50 animate-slideDown">
            <div className="bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>{toastMessage}</span>
            </div>
          </div>
        )}

        {/* --- MOBILE COMPACT HEADER (sm:hidden matching Mobile Navigation & Figma) --- */}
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
              My Interviews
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

        {/* --- DESKTOP TITLE HEADER (hidden sm:block matching screenshot reference) --- */}
        <div className="hidden sm:block space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            My Interviews
          </h1>
          <p className="text-xs sm:text-sm font-bold text-slate-500">
            Track and manage your upcoming interview sessions.
          </p>
        </div>

        {/* --- MAIN 2-COLUMN LAYOUT (Left list + Right side panels) --- */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 items-start">
          
          {/* ================= LEFT COLUMN: INTERVIEW SESSIONS LIST ================= */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Header row: Green "Upcoming Sessions" + "X Scheduled" count */}
            <div className="flex items-center justify-between pt-1">
              <h2 className="text-xl sm:text-2xl font-black text-[#00C853] tracking-tight">
                Upcoming Sessions
              </h2>

              <span className="text-xs font-bold text-slate-400">
                {isLoading ? (
                  <span className="inline-block h-4 w-16 bg-slate-200 animate-pulse rounded" />
                ) : error ? (
                  '— Scheduled'
                ) : (
                  `${upcoming.length} Scheduled`
                )}
              </span>
            </div>

            {/* Loading Skeleton */}
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2].map((n) => (
                  <div key={n} className="h-44 rounded-2xl bg-slate-200 animate-pulse" />
                ))}
              </div>
            ) : error ? (
              /* Error State */
              <div className="p-8 rounded-3xl bg-white border border-red-200 shadow-sm text-center space-y-4 my-4">
                <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
                <h3 className="text-base font-extrabold text-slate-900">We couldn't load your interviews</h3>
                <p className="text-xs font-semibold text-slate-500">{error}</p>
                <button
                  type="button"
                  onClick={loadInterviewsData}
                  className="px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-[#3000E0] mx-auto cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Retry</span>
                </button>
              </div>
            ) : (
              (() => {
                const cancelledCount = past.filter((i) => i.status === 'CANCELLED').length;
                const missedCount = past.filter((i) => i.status === 'NO_SHOW').length;
                const completedCount = past.length - cancelledCount - missedCount;

                const renderCard = (interview, isPastSession) => {
                  const isCancelled = interview.status === 'CANCELLED';
                  const isMissed = interview.status === 'NO_SHOW';
                  const hasOwnLabel = ENDED_DIFFERENTLY.includes(interview.status);
                  const isOnline = interview.isOnline !== undefined 
                    ? interview.isOnline 
                    : (interview.mode === 'ONLINE' || interview.interviewType === 'ONLINE' || Boolean(interview.meetingLink));
                  const dateInfo = interview.dateInfo || {};
                  const isLive = interview.isLive;

                  return (
                    <div
                      key={interview.id}
                      className={`rounded-2xl border p-5 sm:p-6 transition-all duration-200 flex flex-col sm:flex-row items-start gap-4 sm:gap-6 font-sans ${
                        isLive 
                          ? 'border-emerald-400 ring-2 ring-emerald-400/20 shadow-md shadow-emerald-500/10 bg-white' 
                          : isPastSession
                          ? 'border-slate-200 bg-white/90 shadow-2xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white hover:shadow-md'
                      }`}
                    >
                      {/* Date Badge Box */}
                      <div className={`w-16 sm:w-20 rounded-2xl border p-2.5 sm:p-3 text-center flex flex-col items-center justify-center shrink-0 self-start sm:self-auto ${
                        isLive 
                          ? 'bg-emerald-50/60 border-emerald-200' 
                          : isPastSession
                          ? 'bg-slate-100/70 border-slate-200 text-slate-400'
                          : 'bg-slate-50 border-slate-200/80'
                      }`}>
                        <span className={`text-[10px] font-black uppercase tracking-wider block ${isLive ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {dateInfo.month || 'OCT'}
                        </span>
                        <span className={`text-2xl sm:text-3xl font-black leading-none my-1 block ${isPastSession ? 'text-slate-600' : 'text-slate-900'}`}>
                          {dateInfo.day || '24'}
                        </span>
                        <span className={`text-[11px] font-bold block ${isLive ? 'text-emerald-700 font-black' : isPastSession ? 'text-slate-400' : 'text-slate-500'}`}>
                          {dateInfo.weekday || 'Tue'}
                        </span>
                      </div>

                      {/* Right Details Container */}
                      <div className="space-y-3 min-w-0 flex-1 w-full">
                        
                        {/* Top Line: Round Name + Status Badge */}
                        <div className="flex items-start justify-between gap-3">
                          <h3 className={`text-lg sm:text-xl font-black leading-snug truncate ${isPastSession ? 'text-slate-700' : 'text-slate-900'}`}>
                            {interview.roundName || 'Interview'}
                          </h3>

                          <span className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 border ${
                            isPastSession && !hasOwnLabel
                              ? 'bg-slate-100 text-slate-600 border-slate-200' 
                              : (interview.statusConfig?.badgeClass || 'bg-indigo-50 text-[#3B00FF]')
                          }`}>
                            {isPastSession && !hasOwnLabel ? 'Completed' : (interview.statusConfig?.label || 'Upcoming')}
                          </span>
                        </div>

                        {/* Company & Job Title Line */}
                        {interview.jobId ? (
                          <Link
                            to={`/candidate/jobs/${interview.jobId}`}
                            className="text-xs sm:text-sm font-bold text-slate-600 hover:text-[#3B00FF] hover:underline flex items-center gap-1.5 truncate w-fit transition-colors"
                          >
                            <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                            <span className="truncate">{interview.companyName} - {interview.jobTitle}</span>
                          </Link>
                        ) : (
                          <p className="text-xs sm:text-sm font-bold text-slate-600 flex items-center gap-1.5 truncate">
                            <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                            <span className="truncate">{interview.companyName} - {interview.jobTitle}</span>
                          </p>
                        )}

                        {/* Mode & Time Line */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold text-slate-500 pt-0.5">
                          {isOnline ? (
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Video className={`h-4 w-4 shrink-0 ${isLive ? 'text-emerald-500' : isPastSession ? 'text-slate-400' : 'text-[#3B00FF]'}`} />
                              <span className="font-bold">{interview.provider || 'Google Meet Video Call'}</span>
                            </div>
                          ) : interview.mode === 'PHONE' ? (
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Phone className="h-4 w-4 text-[#3B00FF] shrink-0" />
                              <span className="truncate">{interview.phoneNumber ? `Phone call on ${interview.phoneNumber}` : 'Phone call'}</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <MapPin className="h-4 w-4 text-[#3B00FF] shrink-0" />
                              <span className="truncate">{interview.location?.address || 'In-Person Location'}</span>
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                            <span>{dateInfo.timeRange}</span>
                          </div>
                        </div>

                        {/* Description Paragraph */}
                        {interview.description && (
                          <p className="text-xs sm:text-sm text-slate-500 font-normal leading-relaxed line-clamp-3 pt-1">
                            {interview.description}
                          </p>
                        )}

                        {interview.isRescheduleRequested && (
                          <p className="text-xs font-bold text-amber-700">
                            Waiting for the employer. Your interview stays at this date and time until they change it.
                          </p>
                        )}

                        {/* Action Buttons Row */}
                        <div className="flex flex-wrap items-center gap-3 pt-2">
                          {isCancelled ? (
                            <span className="text-xs font-semibold text-slate-400">
                              This interview was cancelled.
                            </span>
                          ) : isMissed ? (
                            <span className="text-xs font-semibold text-slate-500">
                              The employer marked that you did not attend. If this is a mistake,{' '}
                              <Link to="/candidate/applications" className="font-extrabold text-[#3B00FF] hover:underline">
                                send them a message
                              </Link>.
                            </span>
                          ) : isPastSession ? (
                            <div className="flex flex-wrap items-center gap-3">
                              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-xs sm:text-sm font-bold cursor-not-allowed select-none">
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                                <span>Meeting Ended</span>
                              </div>
                              <span className="text-xs font-semibold text-slate-400">
                                Session completed • Awaiting recruiter feedback
                              </span>
                            </div>
                          ) : (
                            <>
                              {isOnline ? (
                                <button
                                  type="button"
                                  onClick={() => handleJoinMeeting(interview)}
                                  className={`px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-black transition-all shadow-xs cursor-pointer flex items-center gap-2 ${
                                    isLive
                                      ? 'bg-[#00C853] hover:bg-[#00B048] shadow-md shadow-emerald-500/30 ring-2 ring-emerald-400/40 animate-pulse'
                                      : 'bg-[#3B00FF] hover:bg-[#3000D6]'
                                  }`}
                                >
                                  <Video className="h-4 w-4" />
                                  <span>{isLive ? 'Join Interview Now' : 'Join Meeting'}</span>
                                </button>
                              ) : interview.mode === 'PHONE' ? null : (
                                <button
                                  type="button"
                                  onClick={() => handleViewMap(interview)}
                                  className="px-5 py-2.5 rounded-xl border border-[#3B00FF] text-[#3B00FF] hover:bg-purple-50 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                                >
                                  View Map
                                </button>
                              )}

                              {interview.canReschedule && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenReschedule(interview)}
                                  className="px-5 py-2.5 rounded-xl border border-emerald-500 text-emerald-600 hover:bg-emerald-50 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                                >
                                  Reschedule
                                </button>
                              )}
                            </>
                          )}
                        </div>

                      </div>

                    </div>
                  );
                };

                return (
                  <div className="space-y-8">
                    {/* 1. Upcoming Interviews List */}
                    {upcoming.length === 0 ? (
                      <div className="p-8 sm:p-10 rounded-3xl bg-white border border-slate-200 text-center space-y-3 shadow-2xs">
                        <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-[#3B00FF] flex items-center justify-center mx-auto">
                          <Calendar className="h-6 w-6" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-base sm:text-lg font-black text-slate-900">No upcoming interviews scheduled</h3>
                          <p className="text-xs font-semibold text-slate-500 max-w-sm mx-auto">
                            You have no pending sessions right now. Recruiter interview invites will appear here.
                          </p>
                        </div>
                        <Link
                          to="/candidate/applications"
                          className="inline-block px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold shadow-md shadow-[#3B00FF]/20 cursor-pointer"
                        >
                          View Applications
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {upcoming.map(item => renderCard(item, false))}
                      </div>
                    )}

                    {/* 2. Past & Completed Interviews List */}
                    {past.length > 0 && (
                      <div className="pt-4 space-y-4 border-t border-slate-200">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                              Past Sessions
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold">
                              {[completedCount && `${completedCount} Completed`, missedCount && `${missedCount} Missed`, cancelledCount && `${cancelledCount} Cancelled`].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-4">
                          {past.map(item => renderCard(item, true))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )}

          </div>

          {/* ================= RIGHT COLUMN: SIDEBAR PANELS ================= */}
          <div className="space-y-6">
            
            {/* --- PANEL 1: NEXT SESSION --- */}
            <div className="rounded-2xl border border-indigo-100 bg-[#EEF2FF]/60 p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base sm:text-lg font-black text-[#3B00FF]">
                  Next Session
                </h3>
                <Timer className="h-5 w-5 text-[#3B00FF]" />
              </div>

              {nextInterview ? (
                <>
                  {/* Countdown subtitle */}
                  <p className="text-xs font-bold text-slate-600">
                    {typeof countdownText === 'object' && countdownText !== null 
                      ? (countdownText.formattedCountdown || 'Starting soon') 
                      : (countdownText || 'Starting soon')}
                  </p>

                  {/* Preparation checklist items */}
                  <div className="space-y-2.5 pt-1">
                    {/* Item 1: System Check */}
                    <button
                      type="button"
                      onClick={handleOpenSystemCheck}
                      className="w-full text-left p-3 rounded-xl bg-white border border-slate-200/80 hover:border-[#3B00FF]/40 transition-colors flex items-center justify-between shadow-2xs group cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`h-5 w-5 rounded-full flex items-center justify-center text-white shrink-0 ${prepChecklist.systemCheckCompleted ? 'bg-emerald-500' : 'bg-slate-200'}`}>
                          {prepChecklist.systemCheckCompleted ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <MonitorCheck className="h-3 w-3 text-slate-500" />}
                        </div>
                        <span className="text-xs font-bold text-slate-800 group-hover:text-[#3B00FF]">
                          System Check Complete
                        </span>
                      </div>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${prepChecklist.systemCheckCompleted ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-[#3B00FF]'}`}>
                        {prepChecklist.systemCheckCompleted ? 'Ready' : 'Check'}
                      </span>
                    </button>

                    {/* Item 2: Review notes prepared */}
                    <button
                      type="button"
                      onClick={handleOpenNotesModal}
                      className="w-full text-left p-3 rounded-xl bg-white border border-slate-200/80 hover:border-[#3B00FF]/40 transition-colors flex items-center justify-between shadow-2xs group cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`h-5 w-5 rounded-full flex items-center justify-center text-white shrink-0 ${prepChecklist.reviewNotesPrepared ? 'bg-emerald-500' : 'bg-slate-200'}`}>
                          {prepChecklist.reviewNotesPrepared ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <FileText className="h-3 w-3 text-slate-500" />}
                        </div>
                        <span className="text-xs font-bold text-slate-800 group-hover:text-[#3B00FF]">
                          Review notes prepared
                        </span>
                      </div>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${prepChecklist.reviewNotesPrepared ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-[#3B00FF]'}`}>
                        {prepChecklist.reviewNotesPrepared ? 'Saved' : 'Open'}
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-2 pt-1 text-center py-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-indigo-100 text-slate-700 text-xs font-bold shadow-2xs">
                    {error ? <AlertCircle className="h-4 w-4 text-red-500 shrink-0" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />}
                    <span>{error ? "Couldn't load your next session" : 'No upcoming session'}</span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 leading-relaxed px-1">
                    {error ? 'Use Retry to load your interviews again.' : 'When your next interview is scheduled, live countdown and preparation tasks will activate automatically.'}
                  </p>
                </div>
              )}
            </div>

            {/* --- PANEL 2: STAY PREPARED --- */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-2xs">
              <div className="flex items-center gap-2 text-slate-900">
                <Sparkles className="h-5 w-5 text-[#3B00FF]" />
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  Stay Prepared
                </h3>
              </div>

              <div className="space-y-4">
                {/* Step 1 */}
                <div className="flex items-start gap-3">
                  <div className="h-6 w-6 rounded-full bg-indigo-50 text-[#3B00FF] font-black text-xs flex items-center justify-center shrink-0 mt-0.5 border border-indigo-100">
                    1
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-black text-slate-900">Test your setup</h4>
                    <p className="text-[11px] font-semibold text-slate-500 leading-relaxed">
                      Ensure your camera and microphone are working well before remote calls.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex items-start gap-3">
                  <div className="h-6 w-6 rounded-full bg-indigo-50 text-[#3B00FF] font-black text-xs flex items-center justify-center shrink-0 mt-0.5 border border-indigo-100">
                    2
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-black text-slate-900">Review JD carefully</h4>
                    <p className="text-[11px] font-semibold text-slate-500 leading-relaxed">
                      Align your past experiences with the core responsibilities listed.
                    </p>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* ================= RESCHEDULE INTERVIEW MODAL ================= */}
        {rescheduleModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4" onMouseDown={onOutside(closeRescheduleOutside)}>
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-scaleUp border border-slate-100">
              
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                <div className="space-y-0.5">
                  <h3 className="text-lg font-black text-slate-900">
                    Request Reschedule
                  </h3>
                  <p className="text-xs font-bold text-slate-500 truncate">
                    {rescheduleTarget?.roundName} • {rescheduleTarget?.companyName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRescheduleModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Feedback messages */}
              {rescheduleSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                  {rescheduleSuccessMsg}
                </div>
              )}
              {rescheduleErrorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-bold border border-rose-200">
                  {rescheduleErrorMsg}
                </div>
              )}

              {/* Reschedule Form */}
              <form onSubmit={handleSubmitReschedule} className="space-y-4">
                
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-700 block">
                    Preferred Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={todayInIndia()}
                    value={rescheduleForm.preferredDate}
                    onChange={(e) => setRescheduleForm({ ...rescheduleForm, preferredDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#3B00FF]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-700 block">
                    Preferred Time Slot *
                  </label>
                  <ClockTimePicker
                    value={rescheduleForm.preferredTime}
                    onChange={(newTime) => setRescheduleForm({ ...rescheduleForm, preferredTime: newTime })}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-700 block">
                    Reason for Reschedule *
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Briefly state why you need to reschedule..."
                    value={rescheduleForm.reason}
                    onChange={(e) => setRescheduleForm({ ...rescheduleForm, reason: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#3B00FF] resize-none"
                  />
                </div>

                {/* Submit Actions */}
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setRescheduleModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmittingReschedule}
                    className="px-5 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold hover:bg-[#3000D6] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isSubmittingReschedule ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>

              </form>

            </div>
          </div>
        )}

        {/* System Check Modal */}
        {systemCheckModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4" onMouseDown={onOutside(() => setSystemCheckModalOpen(false))}>
            <div className="bg-white rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900">Pre-Interview System Check</h3>
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    Verify your connection, browser, camera, and microphone before joining.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSystemCheckModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3">
                {[
                  { key: 'network', title: 'Internet Connection', icon: Wifi, data: systemCheckResults.network },
                  { key: 'browser', title: 'Browser Media Support', icon: MonitorCheck, data: systemCheckResults.browser },
                  { key: 'media', title: 'Camera & Microphone', icon: Mic, data: systemCheckResults.media }
                ].map(({ key, title, icon: Icon, data }) => (
                  <div key={key} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 text-[#3B00FF]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900">{title}</p>
                        <p className="text-[11px] font-medium text-slate-500 truncate">{data.label}</p>
                      </div>
                    </div>
                    <span className={`text-[10px] font-black px-2.5 py-1 rounded-full shrink-0 ${
                      data.status === 'pass'
                        ? 'bg-emerald-100 text-emerald-700'
                        : data.status === 'warn'
                          ? 'bg-amber-100 text-amber-700'
                          : data.status === 'fail'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-200 text-slate-600'
                    }`}>
                      {data.status === 'pass' ? 'Passed' : data.status === 'warn' ? 'Attention' : data.status === 'fail' ? 'Failed' : 'Checking'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={runSystemCheck}
                  disabled={systemCheckRunning}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {systemCheckRunning ? 'Checking...' : 'Re-run Check'}
                </button>
                <div className="flex items-center gap-2">
                  {prepChecklist.systemCheckCompleted && (
                    <button
                      type="button"
                      onClick={() => handleTogglePrep('systemCheckCompleted')}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      Unmark
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCompleteSystemCheck}
                    className="px-4 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold hover:bg-[#3000D6] transition-colors cursor-pointer"
                  >
                    Mark Complete
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Review Notes & Interview Prep Modal */}
        {notesModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4" onMouseDown={onOutside(closeNotesOutside)}>
            <div className="bg-white rounded-3xl w-full max-w-lg p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900">Interview Prep & Review Notes</h3>
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    {nextInterview ? `${nextInterview.companyName} — ${nextInterview.jobTitle}` : 'Upcoming Interview'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotesModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {nextInterview && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#3B00FF]">{nextInterview.roundName}</span>
                    <span className="font-bold text-slate-600">{nextInterview.scheduledAtFormatted}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-600 font-medium">
                    <span>{nextInterview.isOnline ? nextInterview.provider : nextInterview.mode === 'PHONE' ? 'Phone call' : (nextInterview.location?.address || 'In-Person')}</span>
                    {nextInterview.isOnline && nextInterview.meetingLink && (
                      <a
                        href={nextInterview.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#3B00FF] hover:underline"
                      >
                        Meeting Link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {notesSavedMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                  {notesSavedMsg}
                </div>
              )}

              <form onSubmit={handleSaveNotes} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-slate-700 block">
                    Your Preparation Notes & Questions
                  </label>
                  <textarea
                    rows={5}
                    placeholder="Jot down key projects, talking points, or questions to ask the interviewer..."
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#3B00FF] resize-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setNotesModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold hover:bg-[#3000D6] transition-colors cursor-pointer"
                  >
                    Save & Mark Prepared
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </CandidateLayout>
  );
}
