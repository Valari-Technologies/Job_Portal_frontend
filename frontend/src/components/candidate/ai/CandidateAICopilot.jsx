import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  X, Send, Bot, User, CheckCircle2, 
  Building2, MapPin, Briefcase, ChevronRight, 
  RotateCcw, ArrowRight, AlertCircle, Loader2,
  ArrowLeft, Paperclip
} from 'lucide-react';
import {
  sendAICopilotMessage, startMockInterview, reviewMockAnswer, summariseMockInterview, applyPlannedJob
} from '../../../services/candidate/candidateAiCopilotService';
import { uploadCandidateResume } from '../../../services/candidate/candidateResumeService';

const INITIAL_WELCOME_MESSAGES = [
  {
    id: 'initial_welcome',
    sender: 'ai',
    text: "👋 Hi! I'm **Nexiv**, your AI Career Copilot. I can find jobs and explain how you match them, apply when you confirm, track your applications, interviews and offers, and answer career questions. I can also run a practice interview, and you can write to me in English, Tamil or Tanglish.",
    quickActions: [
      "Recommend jobs matching my skills",
      "Practice a mock interview",
      "Apply to 3 jobs for me",
      "When is my interview?",
      "Upload Resume",
      "Track my applications",
      "Jobs in Tamil Nadu"
    ]
  }
];

// Suggestions that open a page instead of sending a message.
const PAGE_ACTIONS = {
  'Complete Profile': '/candidate/profile',
  'Open Interviews': '/candidate/interviews',
  'Open Applications': '/candidate/applications'
};

export default function CandidateAICopilot() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // The last job search and the jobs shown, for "only remote ones" or "the second one".
  const searchRef = useRef(null);
  const shownJobIdsRef = useRef([]);
  const [isOpen, setIsOpen] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [applyingJobId, setApplyingJobId] = useState(null);
  
  // Pending confirmation state for safety
  const [pendingConfirmJob, setPendingConfirmJob] = useState(null);
  const [pendingResumeJob, setPendingResumeJob] = useState(null);
  const [isUploadingResume, setIsUploadingResume] = useState(false);
  // A practice interview in progress: { job, questions, index, rounds }. Kept only in this window.
  const [interview, setInterview] = useState(null);
  const interviewRef = useRef(null);
  // An apply plan waiting for the candidate: { jobs: [{..., included, note}], resume, aiNotes, phase, done }.
  const [plan, setPlan] = useState(null);
  const stopRef = useRef(false);

  // In-memory messages state (starts fresh on login / visit / leave)
  const [messages, setMessages] = useState(INITIAL_WELCOME_MESSAGES);

  const messagesEndRef = useRef(null);
  const resumeInputRef = useRef(null);

  // Clear any legacy persisted chat from previous sessions
  useEffect(() => {
    try {
      sessionStorage.removeItem('candidate_ai_copilot_messages');
      localStorage.removeItem('candidate_ai_copilot_messages');
    } catch (_) {}
  }, []);

  // Auto scroll to bottom
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isOpen]);

  // Lock body scroll on mobile when full screen copilot is open
  useEffect(() => {
    if (isOpen && window.innerWidth < 640) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  const addAiMessage = (text, quickActions = []) => {
    setMessages(prev => [...prev, { id: `ai_${Date.now()}_${Math.random()}`, sender: 'ai', text, quickActions }]);
  };

  const updateInterview = (next) => {
    interviewRef.current = next;
    setInterview(next);
  };

  // An answer is only valid in the same way the server accepts it.
  const answerOk = (q, value) => {
    const text = String(value ?? '').trim();
    if (!text) return false;
    if (q.type === 'YES_NO') return text === 'YES' || text === 'NO';
    if (q.type === 'NUMBER') return Number.isFinite(Number(text)) && Number(text) >= 0;
    return true;
  };
  const unansweredCount = (p) => p
    ? p.jobs.filter(j => j.included).reduce(
        (sum, j) => sum + (j.questions || []).filter(q => !answerOk(q, j.answers?.[q.id])).length, 0)
    : 0;
  const setAnswer = (jobId, questionId, value) => {
    setPlan(prev => prev && ({
      ...prev,
      jobs: prev.jobs.map(j => (j.id === jobId ? { ...j, answers: { ...(j.answers || {}), [questionId]: value } } : j))
    }));
  };

  const updatePlanJob = (id, change) => {
    setPlan(prev => prev && ({ ...prev, jobs: prev.jobs.map(j => (j.id === id ? { ...j, ...change } : j)) }));
  };

  // Applies the approved jobs one by one, so Stop works between jobs.
  const runPlan = async () => {
    if (!plan || plan.phase !== 'review') return;
    const chosen = plan.jobs.filter(j => j.included);
    if (!chosen.length || unansweredCount(plan) > 0) return;
    stopRef.current = false;
    setPlan({ ...plan, phase: 'running', done: 0 });
    const applied = [];
    const skipped = [];
    let stopped = false;
    for (let i = 0; i < chosen.length; i += 1) {
      if (stopRef.current) { stopped = true; break; }
      const job = chosen[i];
      try {
        const res = await applyPlannedJob(job.id, job.note, job.questions?.length ? job.answers : undefined);
        if (res.status === 'APPLIED') applied.push(job);
        else skipped.push(`${job.title}: ${res.message || 'not sent'}`);
      } catch (err) {
        skipped.push(`${job.title}: ${err.message}`);
      }
      setPlan(prev => prev && ({ ...prev, done: i + 1 }));
    }
    const notSent = chosen.length - applied.length - skipped.length;
    const lines = [applied.length ? `✅ **Applied to ${applied.length} job(s)**` : '**No application was sent.**'];
    applied.forEach(j => lines.push(`• ${j.title} at ${j.company}`));
    if (skipped.length) {
      lines.push('', `⚠️ **Skipped ${skipped.length}**`);
      skipped.forEach(t => lines.push(`• ${t}`));
    }
    if (stopped && notSent > 0) lines.push('', `You stopped me, so ${notSent} job(s) were not sent.`);
    lines.push('', 'You can follow each one in your Applications tab.');
    setPlan(null);
    addAiMessage(lines.join('\n'), ['Track my applications', 'Recommend jobs matching my skills']);
  };

  const INTERVIEW_CHIPS = ['Skip question', 'End interview'];

  const askQuestion = (state) => {
    const total = state.questions.length;
    addAiMessage(`**Question ${state.index + 1} of ${total}**\n${state.questions[state.index]}`, INTERVIEW_CHIPS);
  };

  const beginInterview = async (jobId) => {
    if (interviewRef.current) return;
    setIsTyping(true);
    try {
      const data = await startMockInterview(jobId);
      const state = { job: data.job, questions: data.questions, index: 0, rounds: [] };
      updateInterview(state);
      addAiMessage(
        `🎤 **Practice interview: ${data.job.title}** at ${data.job.company}\n` +
        `${data.questions.length} questions, one by one. Type your answer, or skip a question. This is only practice.` +
        (data.ai ? '' : '\n\nThese are standard questions built from the job skills, because the AI is busy right now. Feedback may not be available.')
      );
      askQuestion(state);
    } catch (err) {
      addAiMessage(`⚠️ ${err.message}`, ['Recommend jobs matching my skills']);
    } finally {
      setIsTyping(false);
    }
  };

  const finishInterview = async (state) => {
    updateInterview(null);
    const answered = state.rounds.some(r => !r.skipped);
    if (!state.rounds.length || !answered) {
      addAiMessage('Practice stopped. You can start another one anytime.', ['Practice a mock interview', 'Recommend jobs matching my skills']);
      return;
    }
    setIsTyping(true);
    try {
      const data = await summariseMockInterview(state.job.id, state.rounds);
      addAiMessage(data.summary, ['Practice a mock interview', 'Recommend jobs matching my skills']);
    } catch (err) {
      addAiMessage(`⚠️ ${err.message}`, ['Practice a mock interview']);
    } finally {
      setIsTyping(false);
    }
  };

  const nextStep = async (state) => {
    if (state.index + 1 >= state.questions.length) {
      await finishInterview(state);
      return;
    }
    const next = { ...state, index: state.index + 1 };
    updateInterview(next);
    askQuestion(next);
  };

  const handleInterviewInput = async (text) => {
    const state = interviewRef.current;
    if (!state) return;
    setMessages(prev => [...prev, { id: `user_${Date.now()}`, sender: 'user', text }]);

    if (/^(end|stop|quit|exit)( interview)?$/i.test(text)) {
      await finishInterview(state);
      return;
    }
    const question = state.questions[state.index];
    if (/^skip( question)?$/i.test(text)) {
      await nextStep({ ...state, rounds: [...state.rounds, { question, answer: '', score: null, skipped: true }] });
      return;
    }

    setIsTyping(true);
    try {
      const review = await reviewMockAnswer(state.job.id, question, text);
      const lines = [`**Score: ${review.score}/5**`];
      if (review.good) lines.push(`✅ ${review.good}`);
      if (review.improve) lines.push(`📌 ${review.improve}`);
      addAiMessage(lines.join('\n'));
      setIsTyping(false);
      await nextStep({ ...state, rounds: [...state.rounds, { question, answer: text, score: review.score, skipped: false }] });
    } catch (err) {
      // The same question stays open, so the candidate can try again or skip.
      addAiMessage(`⚠️ ${err.message}`, INTERVIEW_CHIPS);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSendMessage = async (customText = null, action = null, targetJobId = null) => {
    const textToSend = customText || inputMessage.trim();
    if (!textToSend && !action) return;

    // While a practice interview is running, what the candidate types is the answer.
    if (interviewRef.current && !action) {
      if (!customText) setInputMessage('');
      await handleInterviewInput(textToSend);
      return;
    }

    if (!customText && !action) {
      setInputMessage('');
    }

    // Add user message if typed
    if (textToSend && !action) {
      const userMsg = {
        id: `user_${Date.now()}`,
        sender: 'user',
        text: textToSend
      };
      setMessages(prev => [...prev, userMsg]);
    }

    setIsTyping(true);
    setPendingConfirmJob(null);

    const jobPage = pathname.match(/^\/candidate\/jobs\/(\d+)/);
    const memory = {
      history: messages.slice(1).slice(-6).map(m => ({ role: m.sender === 'ai' ? 'ai' : 'user', text: m.text || '' })),
      context: {
        search: searchRef.current,
        job_ids: shownJobIdsRef.current,
        page_job_id: jobPage ? Number(jobPage[1]) : null
      }
    };

    try {
      const response = await sendAICopilotMessage(textToSend, action, targetJobId, memory);
      if (response.search) searchRef.current = response.search;
      if (response.recommended_jobs?.length) {
        shownJobIdsRef.current = response.recommended_jobs.map(j => j.id);
      }
      
      const aiMsg = {
        id: `ai_${Date.now()}`,
        sender: 'ai',
        text: response.reply,
        recommendedJobs: response.recommended_jobs || null,
        applications: response.applications || null,
        actionResult: response.action_result || null,
        quickActions: response.suggested_actions || []
      };

      if (response.confirmation_required && response.target_job) {
        setPendingConfirmJob(response.target_job);
      }

      if (response.action_result?.requires_resume && response.action_result?.job_id) {
        setPendingResumeJob({
          id: response.action_result.job_id,
          title: response.action_result.job_title,
          company: response.action_result.company
        });
      }

      setMessages(prev => [...prev, aiMsg]);
      if (response.apply_plan?.jobs?.length) {
        setPlan({
          jobs: response.apply_plan.jobs.map(j => ({ ...j, included: true, note: j.note || '', answers: {} })),
          resume: response.apply_plan.resume,
          aiNotes: response.apply_plan.ai_notes,
          phase: 'review',
          done: 0
        });
      }
      if (response.start_mock_interview?.id) {
        setIsTyping(false);
        await beginInterview(response.start_mock_interview.id);
      }
    } catch (err) {
      const errorMsg = {
        id: `err_${Date.now()}`,
        sender: 'ai',
        text: `⚠️ ${err.message || 'Sorry, I ran into an error connecting to the server. Please try again.'}`
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
      setApplyingJobId(null);
    }
  };

  const handleApplyClick = (job) => {
    setPendingConfirmJob(job);
  };

  const handleConfirmApply = async (job) => {
    setApplyingJobId(job.id);
    setPendingConfirmJob(null);

    // Add candidate action in chat
    const userMsg = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: `Apply to ${job.title} at ${job.company}`
    };
    setMessages(prev => [...prev, userMsg]);

    await handleSendMessage(
      `Apply to ${job.title} at ${job.company}`, 
      'APPLY_JOB', 
      job.id
    );
  };

  const handleClearChat = () => {
    setMessages(INITIAL_WELCOME_MESSAGES);
    searchRef.current = null;
    shownJobIdsRef.current = [];
    setPendingConfirmJob(null);
    setPendingResumeJob(null);
    updateInterview(null);
    stopRef.current = true;
    setPlan(null);
  };

  const handleTriggerResumeUpload = () => {
    if (isUploadingResume || isTyping) return;
    resumeInputRef.current?.click();
  };

  const handleResumeFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;

    setMessages(prev => [
      ...prev,
      {
        id: `user_resume_${Date.now()}`,
        sender: 'user',
        text: `📄 Uploading resume: ${file.name}`
      }
    ]);
    setIsUploadingResume(true);

    try {
      const res = await uploadCandidateResume(file, { title: file.name, setDefault: true });
      if (res?.success) {
        const jobToRetry = pendingResumeJob;
        setPendingResumeJob(null);
        setMessages(prev => [
          ...prev,
          {
            id: `ai_resume_ok_${Date.now()}`,
            sender: 'ai',
            text: jobToRetry
              ? `✅ Resume **${file.name}** uploaded successfully! Would you like to submit your application for **${jobToRetry.title}** at **${jobToRetry.company}** now?`
              : `✅ Resume **${file.name}** uploaded and set as your active resume! You can now apply to any job directly.`,
            quickActions: jobToRetry
              ? ["Recommend jobs matching my skills", "Track my applications"]
              : ["Recommend jobs matching my skills", "Track my applications", "Jobs in Tamil Nadu"]
          }
        ]);
        if (jobToRetry) {
          setPendingConfirmJob(jobToRetry);
        }
      } else {
        setMessages(prev => [
          ...prev,
          {
            id: `ai_resume_err_${Date.now()}`,
            sender: 'ai',
            text: `⚠️ ${res?.message || 'Failed to upload resume. Please upload a valid PDF or DOCX file (max 5MB).'}`
          }
        ]);
      }
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: `ai_resume_err_${Date.now()}`,
          sender: 'ai',
          text: '⚠️ Network error while uploading resume. Please try again.'
        }
      ]);
    } finally {
      setIsUploadingResume(false);
    }
  };

  return (
    <>
      {/* --- FLOATING TRIGGER BUTTON (FAB) --- */}
      {!isOpen && (
        <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 sm:z-50 font-sans pointer-events-auto">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="group relative flex items-center gap-2 rounded-full bg-gradient-to-r from-[#3B00FF] to-indigo-700 px-4 py-3 sm:px-5 sm:py-3.5 text-white shadow-xl shadow-indigo-500/30 transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer"
            aria-label="Open Nexiv"
          >
            <span className="relative flex h-2.5 w-2.5 sm:h-3 sm:w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 sm:h-3 sm:w-3 bg-emerald-500"></span>
            </span>
            <span className="font-black text-xs sm:text-sm tracking-wide">Nexiv</span>
          </button>
        </div>
      )}

      {/* --- CHAT MODAL / FULL-SCREEN WINDOW --- */}
      {isOpen && (
        <div className="fixed inset-0 z-50 sm:inset-auto sm:bottom-6 sm:right-6 flex flex-col h-[100dvh] sm:h-[590px] w-full sm:w-[420px] bg-white sm:rounded-3xl sm:shadow-3xl sm:border sm:border-slate-200 overflow-hidden font-sans animate-scaleUp">
          
          {/* HEADER */}
          <div className="flex items-center justify-between bg-gradient-to-r from-[#3B00FF] to-indigo-800 px-4 py-3.5 sm:px-5 sm:py-4 text-white shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* Mobile Back Button */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="sm:hidden p-1.5 -ml-1 text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                title="Back to portal"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div>
                <h3 className="text-sm font-black tracking-tight leading-tight flex items-center gap-2">
                  Nexiv
                  <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[9px] font-bold text-emerald-300 border border-emerald-400/30">
                    Live
                  </span>
                </h3>
                <p className="text-[11px] font-medium text-indigo-200">
                  Automated job application & matching
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearChat}
                title="Reset conversation"
                className="rounded-lg p-1.5 text-indigo-200 hover:bg-white/10 hover:text-white transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close Copilot"
                className="rounded-lg p-1.5 text-indigo-200 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* MESSAGES BODY */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
            {messages.map((msg) => {
              const isAi = msg.sender === 'ai';

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isAi ? 'items-start' : 'items-end'}`}
                >
                  <div className={`flex items-start gap-2 max-w-[90%] ${isAi ? '' : 'flex-row-reverse'}`}>
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      isAi ? 'bg-[#3B00FF] text-white' : 'bg-slate-700 text-white'
                    }`}>
                      {isAi ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                    </div>

                    <div className={`rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                      isAi 
                        ? 'bg-white text-slate-800 border border-slate-200/80 shadow-xs' 
                        : 'bg-[#3B00FF] text-white shadow-xs'
                    }`}>
                      <div className="whitespace-pre-line font-medium">
                        {msg.text.split('**').map((chunk, i) => 
                          i % 2 === 1 ? <strong key={i} className="font-black">{chunk}</strong> : chunk
                        )}
                      </div>
                    </div>
                  </div>

                  {/* RECOMMENDED JOBS LIST CARDS */}
                  {msg.recommendedJobs && msg.recommendedJobs.length > 0 && (
                    <div className="mt-3 w-full space-y-2.5 pl-9">
                      {msg.recommendedJobs.map((job) => (
                        <div
                          key={job.id}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2 hover:border-[#3B00FF]/40 transition-all"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-xs font-black text-slate-900 leading-snug">
                                {job.title}
                              </h4>
                              <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1 mt-0.5">
                                <Building2 className="h-3 w-3 text-slate-400" />
                                {job.company}
                              </p>
                            </div>
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                              {job.salary}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[10px] text-slate-500 font-semibold flex-wrap">
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-slate-400" />
                              {job.location}
                            </span>
                            {job.work_mode && (
                              <span className="flex items-center gap-1">
                                <Briefcase className="h-3 w-3 text-slate-400" />
                                {job.work_mode}
                              </span>
                            )}
                            {job.resume_required === false ? (
                              <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                ⚡ Resume Not Required
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded">
                                📄 Resume Required
                              </span>
                            )}
                          </div>

                          {/* Skill Tags */}
                          {job.skills && job.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {job.skills.map((s, idx) => (
                                <span
                                  key={idx}
                                  className="rounded px-1.5 py-0.5 text-[9px] font-bold bg-indigo-50 text-[#3B00FF] border border-indigo-100"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Action Button */}
                          <div className="pt-1.5 flex items-center justify-between border-t border-slate-100">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => navigate(`/candidate/jobs/${job.id}`)}
                                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 transition-colors"
                              >
                                View details
                              </button>
                              <button
                                type="button"
                                disabled={isTyping || !!interview}
                                onClick={() => beginInterview(job.id)}
                                className="text-[11px] font-bold text-[#3B00FF] hover:underline disabled:opacity-40 disabled:no-underline"
                              >
                                Practice interview
                              </button>
                            </div>

                            {job.already_applied ? (
                              <span className="flex items-center gap-1 text-[11px] font-black text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Applied
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={applyingJobId === job.id}
                                onClick={() => handleApplyClick(job)}
                                className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#3B00FF] to-indigo-600 px-3 py-1.5 text-[11px] font-black text-white hover:opacity-90 transition-opacity cursor-pointer shadow-xs disabled:opacity-50"
                              >
                                {applyingJobId === job.id ? 'Applying...' : 'Apply with Nexiv'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* APPLICATION TRACKING CARDS */}
                  {msg.applications && msg.applications.length > 0 && (
                    <div className="mt-3 w-full space-y-2 pl-9">
                      {msg.applications.map((app) => (
                        <div
                          key={app.id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-2xs hover:border-[#3B00FF]/40 transition-all"
                        >
                          <div>
                            <h4 className="text-xs font-black text-slate-900">{app.title}</h4>
                            <p className="text-[10px] text-slate-500 font-medium">{app.company} • {app.applied_at}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[9px] font-bold text-[#3B00FF]">
                              {app.status}
                            </span>
                            {app.applied_via === 'AI_COPILOT' && (
                              <span title="Submitted by Nexiv" className="text-[9px] font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                                ✨ AI
                              </span>
                            )}
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          navigate('/candidate/applications');
                        }}
                        className="w-full flex items-center justify-center gap-1.5 text-xs font-bold text-[#3B00FF] py-2 hover:underline"
                      >
                        <span>View full Applications Tracker</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* QUICK SUGGESTIONS CHIPS */}
                  {msg.quickActions && msg.quickActions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 pl-9">
                      {msg.quickActions.map((actionText, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (actionText.toLowerCase().includes('upload resume')) {
                              handleTriggerResumeUpload();
                            } else if (PAGE_ACTIONS[actionText]) {
                              navigate(PAGE_ACTIONS[actionText]);
                              // On a phone the chat covers the whole screen.
                              if (window.innerWidth < 640) setIsOpen(false);
                            } else {
                              handleSendMessage(actionText);
                            }
                          }}
                          className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-bold text-[#3B00FF] hover:bg-indigo-50 transition-colors cursor-pointer shadow-2xs"
                        >
                          {actionText}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* TYPING INDICATOR */}
            {isTyping && (
              <div className="flex items-center gap-2 pl-2 text-slate-400">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3B00FF] text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-1 rounded-2xl bg-white border border-slate-200 px-3 py-2 text-xs">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3B00FF]" />
                  <span className="font-bold text-slate-500">Nexiv is thinking...</span>
                </div>
              </div>
            )}

            {/* CONFIRMATION PROMPT DIALOG */}
            {pendingConfirmJob && (
              <div className="mt-2 rounded-2xl border-2 border-[#3B00FF]/30 bg-indigo-50/70 p-4 space-y-3 pl-9 animate-fadeIn">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-[#3B00FF] shrink-0 mt-0.5" />
                  <div>
                    <h5 className="text-xs font-black text-slate-900">
                      Confirm Job Application
                    </h5>
                    <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                      Apply to <strong className="font-bold text-slate-900">{pendingConfirmJob.title}</strong> at <strong className="font-bold text-slate-900">{pendingConfirmJob.company}</strong> using your uploaded profile resume?
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPendingConfirmJob(null)}
                    className="flex-1 rounded-xl border border-slate-300 bg-white py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={applyingJobId === pendingConfirmJob.id}
                    onClick={() => handleConfirmApply(pendingConfirmJob)}
                    className="flex-1 rounded-xl bg-[#3B00FF] py-1.5 text-xs font-black text-white hover:bg-indigo-700 shadow-xs"
                  >
                    {applyingJobId === pendingConfirmJob.id ? 'Submitting...' : 'Yes, Submit Application'}
                  </button>
                </div>
              </div>
            )}

            {/* APPLY PLAN: nothing is sent until the candidate approves */}
            {plan && (
              <div className="mt-2 rounded-2xl border-2 border-[#3B00FF]/30 bg-indigo-50/70 p-4 space-y-3 animate-fadeIn">
                <div>
                  <h5 className="text-xs font-black text-slate-900">Apply plan</h5>
                  <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                    {plan.resume ? <>Your resume <strong className="font-bold text-slate-900">{plan.resume}</strong> will be sent. </> : null}
                    Untick a job to skip it. You can edit each note.
                  </p>
                  {!plan.aiNotes && (
                    <p className="text-[11px] font-bold text-amber-700 mt-1">The AI is busy, so the notes are empty. You can write them or send without one.</p>
                  )}
                </div>

                <div className="space-y-2.5">
                  {plan.jobs.map((job) => (
                    <div key={job.id} className={`rounded-xl border bg-white p-3 space-y-2 ${job.included ? 'border-slate-200' : 'border-slate-200 opacity-50'}`}>
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={job.included}
                          disabled={plan.phase === 'running'}
                          onChange={(e) => updatePlanJob(job.id, { included: e.target.checked })}
                          className="mt-0.5 h-3.5 w-3.5 accent-[#3B00FF]"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-black text-slate-900 leading-snug">{job.title}</span>
                          <span className="block text-[11px] font-bold text-slate-500">{job.company} • {job.location}</span>
                        </span>
                        {job.match !== null && job.match !== undefined && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                            {job.match}% match
                          </span>
                        )}
                      </label>
                      {job.included && job.questions?.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 space-y-2">
                          <p className="text-[11px] font-black text-amber-800">
                            The employer asks {job.questions.length} question(s). Please answer them yourself.
                          </p>
                          {job.questions.map((q) => (
                            <div key={q.id} className="space-y-1">
                              <p className="text-[11px] font-bold text-slate-700">{q.text}</p>
                              {q.type === 'YES_NO' ? (
                                <div className="flex gap-1.5">
                                  {[['YES', 'Yes'], ['NO', 'No']].map(([value, label]) => (
                                    <button
                                      key={value}
                                      type="button"
                                      disabled={plan.phase === 'running'}
                                      aria-pressed={job.answers?.[q.id] === value}
                                      onClick={() => setAnswer(job.id, q.id, value)}
                                      className={`flex-1 rounded-lg border py-1.5 text-[11px] font-black cursor-pointer transition-colors ${
                                        job.answers?.[q.id] === value
                                          ? 'border-[#3B00FF] bg-indigo-50 text-[#3B00FF]'
                                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <input
                                  type={q.type === 'NUMBER' ? 'number' : 'text'}
                                  min={q.type === 'NUMBER' ? 0 : undefined}
                                  step="any"
                                  maxLength={500}
                                  disabled={plan.phase === 'running'}
                                  value={job.answers?.[q.id] || ''}
                                  onChange={(e) => setAnswer(job.id, q.id, e.target.value)}
                                  aria-label={q.text}
                                  className="w-full rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-medium text-slate-800 focus:border-[#3B00FF] focus:outline-none"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {job.included && (
                        <textarea
                          rows={3}
                          maxLength={600}
                          value={job.note}
                          disabled={plan.phase === 'running'}
                          onChange={(e) => updatePlanJob(job.id, { note: e.target.value })}
                          placeholder="Note to the recruiter (optional)"
                          className="w-full rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-medium text-slate-800 focus:border-[#3B00FF] focus:outline-none placeholder-slate-400"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {plan.aiNotes && plan.phase === 'review' && (
                  <p className="text-[11px] font-medium text-slate-500">
                    Notes are written by Nexiv from your resume. Please check that they are true before you approve.
                  </p>
                )}

                {plan.phase === 'review' && unansweredCount(plan) > 0 && (
                  <p className="text-[11px] font-bold text-amber-700">
                    Answer {unansweredCount(plan)} more question(s), or untick that job, to continue.
                  </p>
                )}

                {plan.phase === 'review' ? (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPlan(null)}
                      className="flex-1 rounded-xl border border-slate-300 bg-white py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!plan.jobs.some(j => j.included) || unansweredCount(plan) > 0}
                      onClick={runPlan}
                      className="flex-1 rounded-xl bg-[#3B00FF] py-1.5 text-xs font-black text-white hover:bg-indigo-700 shadow-xs disabled:opacity-40"
                    >
                      Approve and apply to {plan.jobs.filter(j => j.included).length}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3B00FF]" />
                      Applying {Math.min(plan.done + 1, plan.jobs.filter(j => j.included).length)} of {plan.jobs.filter(j => j.included).length}...
                    </span>
                    <button
                      type="button"
                      onClick={() => { stopRef.current = true; }}
                      className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      Stop
                    </button>
                  </div>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* INPUT BAR */}
          <div className="border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3 shrink-0">
            <input
              ref={resumeInputRef}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleResumeFileChange}
              className="hidden"
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                onClick={handleTriggerResumeUpload}
                disabled={isTyping || isUploadingResume}
                title="Upload Resume (PDF/DOCX)"
                aria-label="Upload Resume"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:border-[#3B00FF] hover:text-[#3B00FF] hover:bg-indigo-50 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
              >
                {isUploadingResume ? <Loader2 className="h-4 w-4 animate-spin text-[#3B00FF]" /> : <Paperclip className="h-4 w-4" />}
              </button>
              <input
                type="text"
                placeholder={interview ? 'Type your answer...' : 'Ask Nexiv to find or apply for jobs...'}
                maxLength={interview ? 1500 : undefined}
                value={inputMessage}
                disabled={isTyping || isUploadingResume || plan?.phase === 'running'}
                onChange={(e) => setInputMessage(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#3B00FF] focus:bg-white focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={!inputMessage.trim() || isTyping || isUploadingResume || plan?.phase === 'running'}
                aria-label="Send message"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3B00FF] text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors shrink-0 cursor-pointer shadow-xs"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>

        </div>
      )}

    </>
  );
}

