import { useState } from 'react';
import { 
  X, FileText, Download, Briefcase, Calendar, Phone, Mail, 
  MessageSquare, CheckCircle2, Clock, MapPin, Eye, Star, 
  UserCheck, XCircle, Send, ExternalLink, Sparkles 
} from 'lucide-react';
import ApplicationStatusBadge from './ApplicationStatusBadge';
import { movesFrom } from './kanbanRules';
import { 
  scheduleRecruiterInterviewService, 
  addRecruiterApplicationNoteService 
} from '../../../services/recruiter/recruiterApplicationsService';
import ClockTimePicker from '../../shared/ClockTimePicker';
import ChatModal from '../../shared/ChatModal';
import InterviewSlotsModal from './InterviewSlotsModal';
import ScheduleModeToggle from './ScheduleModeToggle';
import SlotsWaitingNotice from './SlotsWaitingNotice';
import OfferModal from './OfferModal';
import CandidateInterviewFeedbackCard from '../candidates/details/CandidateInterviewFeedbackCard';
import useEscapeKey from '../../../utils/useEscapeKey';

const OFFER_LABEL = { PENDING: 'Pending', ACCEPTED: 'Accepted', DECLINED: 'Declined', WITHDRAWN: 'Withdrawn', EXPIRED: 'Expired' };

export default function ApplicationDetailsDrawer({ application, onClose, onUpdateStatus, onNoteAdded, startWithSchedule = false, unreadCount = 0, onMessagesRead, onOfferChanged, onFeedbackChanged }) {
  const [isSlotsModalOpen, setIsSlotsModalOpen] = useState(false);
  const [slotsVersion, setSlotsVersion] = useState(0);
  const [isOfferOpen, setIsOfferOpen] = useState(false);
  const [internalNote, setInternalNote] = useState('');
  const [notesList, setNotesList] = useState(application?.recruiter_notes || []);
  const [noteError, setNoteError] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  
  // Modals state
  const [isPreviewResumeOpen, setIsPreviewResumeOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(startWithSchedule);
  const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);
  const [isSelectConfirmOpen, setIsSelectConfirmOpen] = useState(false);

  // Escape closes the window on top first; the drawer itself closes only when none is open.
  const hasWindowOpen = isSlotsModalOpen || isOfferOpen || isPreviewResumeOpen || isScheduleModalOpen || isMessageModalOpen || isSelectConfirmOpen;
  useEscapeKey(!hasWindowOpen, onClose);
  useEscapeKey(isScheduleModalOpen && !isSlotsModalOpen, () => setIsScheduleModalOpen(false));
  useEscapeKey(isSelectConfirmOpen, () => setIsSelectConfirmOpen(false));
  useEscapeKey(isPreviewResumeOpen, () => setIsPreviewResumeOpen(false));
  useEscapeKey(isMessageModalOpen, () => setIsMessageModalOpen(false));

  // Schedule Interview form state
  const [interviewType, setInterviewType] = useState('ONLINE');
  const [interviewRound, setInterviewRound] = useState('');
  const [interviewDate, setInterviewDate] = useState(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
  const [interviewTime, setInterviewTime] = useState('11:00 AM');
  const [meetingLink, setMeetingLink] = useState('');
  const [officeLocation, setOfficeLocation] = useState('');
  const [interviewPhone, setInterviewPhone] = useState('');
  const [interviewNotes, setInterviewNotes] = useState('');
  const [scheduleError, setScheduleError] = useState('');
  const [isScheduling, setIsScheduling] = useState(false);


  if (!application) return null;

  const candidate = application.candidate || {};
  const job = application.job || {};
  const currentStatus = application.status || 'APPLIED';
  const match = application.match_details;

  // Robust resume URL and filename resolution
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
  const rawResumeUrl = application.resume_url || application.resume?.file_url || application.resume?.file_path || application.candidate?.resume_url;
  const resumeUrl = rawResumeUrl ? (
    String(rawResumeUrl).startsWith('http://') || String(rawResumeUrl).startsWith('https://') 
      ? rawResumeUrl 
      : `${apiBase}${String(rawResumeUrl).startsWith('/') ? '' : '/media/'}${rawResumeUrl}`
  ) : null;
  const resumeFilename = application.resume_filename || application.resume?.file_name || (resumeUrl ? 'Candidate_Resume.pdf' : null);

  // WhatsApp click-to-chat with job-related prefilled message
  const candidateName = candidate.full_name || 'Candidate';
  const jobTitle = job.title || 'the applied position';
  const companyName = job.company_name || job.company || 'our company';
  const cleanPhone = (candidate.phone || '').replace(/[^0-9]/g, '');
  const phoneWithoutZero = cleanPhone.replace(/^0+/, '');
  const formattedPhone = phoneWithoutZero.startsWith('91') && phoneWithoutZero.length > 10
    ? phoneWithoutZero
    : `91${phoneWithoutZero}`;

  const isSimpleLocal = application.application_type === 'SIMPLE_LOCAL';
  const defaultWhatsappMessage = isSimpleLocal
    ? `Hello ${candidateName}, this is regarding your application for the ${jobTitle} position at ${companyName} on TN Jobz. We reviewed your application and would like to connect with you regarding this opportunity. Please let us know when you are available for a brief conversation. Thank you!`
    : `Hello ${candidateName}, this is regarding your application for the ${jobTitle} position at ${companyName} on TN Jobz. We reviewed your profile and would like to connect with you regarding the next steps. Please let us know when you are available for a brief conversation. Thank you!`;

  const whatsappUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(defaultWhatsappMessage)}`;

  const handleAddNote = async (e) => {
    e.preventDefault();
    const text = internalNote.trim();
    if (!text || isSavingNote) return;
    setNoteError('');
    setIsSavingNote(true);
    const res = await addRecruiterApplicationNoteService(application.id, text);
    setIsSavingNote(false);
    if (!res.success) {
      setNoteError(res.message);
      return;
    }
    setNotesList(prev => [...prev, res.note]);
    onNoteAdded?.(application.id, res.note);
    setInternalNote('');
  };

  const handleConfirmSchedule = async (e) => {
    e.preventDefault();
    setScheduleError('');
    setIsScheduling(true);
    try {
      const payload = {
        application_id: application.id,
        candidate_name: candidate.full_name,
        job_title: job.title,
        interview_type: interviewType,
        round_title: interviewRound,
        scheduled_date: interviewDate,
        scheduled_time: interviewTime,
        meeting_link: interviewType === 'ONLINE' ? meetingLink.trim() : '',
        location: interviewType === 'IN_PERSON' ? officeLocation.trim() : '',
        phone_number: interviewType === 'PHONE' ? (interviewPhone.trim() || candidate.phone || '') : '',
        notes: interviewNotes
      };
      const res = await scheduleRecruiterInterviewService(application.id, payload);
      if (res && res.success === false) {
        setScheduleError(res.message || 'Unable to schedule interview.');
        return;
      }
      onUpdateStatus(application.id, 'INTERVIEW');
      setIsScheduleModalOpen(false);
    } catch (err) {
      console.error('Failed to schedule interview:', err);
      setScheduleError('Failed to schedule interview. Please try again.');
    } finally {
      setIsScheduling(false);
    }
  };

  const handleConfirmSelect = () => {
    onUpdateStatus(application.id, 'SELECTED');
    setIsSelectConfirmOpen(false);
  };

  const normalizedStatus = (currentStatus === 'VIEWED' || currentStatus === 'Under Review') ? 'UNDER_REVIEW' : currentStatus;
  // Moves the server accepts from this stage; the other decision buttons stay off.
  const allowedMoves = movesFrom(String(normalizedStatus || '').toUpperCase());
  const moveProps = (target) => (allowedMoves.includes(target) || target === normalizedStatus ? {} : { disabled: true, title: 'Not available at this stage' });
  const OFF = 'disabled:opacity-40 disabled:cursor-not-allowed';

  // Evaluation tracking steps
  const steps = [
    { key: 'APPLIED', label: 'Applied' },
    { key: 'UNDER_REVIEW', label: 'Under Review' },
    { key: 'SHORTLISTED', label: 'Shortlisted' },
    { key: 'INTERVIEW', label: 'Interview' },
    { key: 'SELECTED', label: 'Selected' }
  ];

  const getStepStatus = (stepKey) => {
    const order = ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'SELECTED'];
    const currentIdx = order.indexOf(normalizedStatus);
    const stepIdx = order.indexOf(stepKey);
    if (normalizedStatus === 'REJECTED') {
      return stepKey === 'APPLIED' ? 'completed' : 'inactive';
    }
    if (currentIdx === -1) return 'inactive';
    if (stepIdx < currentIdx) return 'completed';
    if (stepIdx === currentIdx) return 'current';
    return 'inactive';
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs animate-fadeIn">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col justify-between overflow-y-auto font-sans">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-start justify-between gap-3 sticky top-0 bg-white z-20">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-[10px] font-black uppercase text-[#3B00FF] tracking-wider">
                Recruiter Evaluation Hub
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold border border-slate-200">
                {application.application_type === 'SIMPLE_LOCAL' ? 'Local Hiring' : 'Professional Recruitment'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1 truncate">{candidate.full_name || 'Candidate Details'}</h2>
            <p className="text-xs font-bold text-slate-500 truncate">
              Applied for <span className="font-extrabold text-[#3B00FF]">{job.title || application.job_title || 'Job'}</span> at <span className="text-slate-800 font-extrabold">{job.company_name || application.company_name || 'Company'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0 -mr-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-3.5 sm:p-6 space-y-5 sm:space-y-6 flex-1 min-w-0 overflow-x-hidden">


          {/* Applied Job & Position Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-3.5 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-[#3B00FF]" />
                Applied Position
              </span>
              <ApplicationStatusBadge status={currentStatus} />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div>
                <h4 className="text-sm sm:text-base font-black text-slate-900 flex flex-wrap items-center gap-2">
                  <span>{job.title || application.job_title || 'Job'}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-[#3B00FF] text-xs font-bold border border-indigo-100">
                    {job.company_name || application.company_name || 'Company'}
                  </span>
                </h4>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-1.5 text-xs font-semibold text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{job.location || 'Not specified'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{job.work_mode || 'Not specified'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>Applied: {application.applied_time || 'Not available'}</span>
                  </span>
                </div>
              </div>

              <div className="sm:text-right shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 block">Offered Compensation</span>
                <span className="text-xs font-black text-slate-800">{job.salary || 'Not disclosed'}</span>
              </div>
            </div>
          </div>
          
          {/* Why this resume score */}
          {match && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-3.5 sm:p-5 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#3B00FF]" />
                  Resume match
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#3B00FF] border border-indigo-100 text-[10px] font-black">
                  {match.score != null ? `${match.score}% resume match` : 'No score'}
                </span>
              </div>
              {match.status !== 'OK' && (
                <p className="text-xs font-semibold text-slate-500">
                  {{
                    NO_RESUME: 'This applicant has no resume, so there is nothing to score.',
                    UNREADABLE: 'No text could be read from this resume (it may be a scanned picture). Open it to judge it yourself.',
                    NO_JOB_SKILLS: 'Add skills to this job to score resumes against it.',
                  }[match.status]}
                </p>
              )}
              {match.status === 'OK' && (<>
              <div className="flex flex-wrap gap-1.5">
                {match.matched_skills.map(skill => (
                  <span key={skill} className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                    ✓ {skill}
                  </span>
                ))}
                {match.missing_skills.map(skill => (
                  <span key={skill} className="px-2 py-0.5 rounded-lg bg-red-50 text-red-700 border border-red-100 text-[11px] font-bold">
                    ✕ {skill}
                  </span>
                ))}
              </div>
              <p className="text-xs font-semibold text-slate-500">
                {match.required_years > 0
                  ? `Experience: ${match.candidate_years} of ${match.required_years} years required`
                  : 'Experience: no minimum for this job'}
                {match.location_fit && ` • Location: ${{ MATCH: 'matches', SAME_STATE: 'same state only', DIFFERENT: 'different' }[match.location_fit]}`}
              </p>
              <p className="text-xs font-semibold text-slate-500">
                Score: skills named in the resume {match.points.skills}/70 • experience {match.points.experience}/20 • job title {match.points.title}/10
              </p>
              </>)}
            </div>
          )}

          {/* Details given while applying */}
          {(application.current_ctc || application.notice_period) && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-3.5 sm:p-5 grid grid-cols-2 gap-3 shadow-2xs">
              <div>
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Current CTC</span>
                <span className="text-xs font-black text-slate-900">{application.current_ctc || 'Not given'}</span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Notice Period</span>
                <span className="text-xs font-black text-slate-900">{application.notice_period || 'Not given'}</span>
              </div>
            </div>
          )}

          {/* Screening answers */}
          {application.screening_answers?.length > 0 && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-3.5 sm:p-5 space-y-3 shadow-2xs">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Screening Answers</span>
              {application.screening_answers.map(item => (
                <div key={item.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">{item.question}</p>
                    <p className="text-xs font-black text-slate-900 break-words">
                      {item.type === 'YES_NO' ? (item.answer === 'YES' ? 'Yes' : 'No') : item.answer}
                    </p>
                  </div>
                  {item.matched !== null && (
                    <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border shrink-0 ${
                      item.matched ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-100'
                    }`}>
                      {item.matched ? '✓ As wanted' : '✕ Not as wanted'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Candidate Profile Hero Card */}
          <div className="bg-gradient-to-br from-slate-50 to-indigo-50/40 rounded-2xl sm:rounded-3xl border border-slate-200 p-3.5 sm:p-5 space-y-4">
            <div className="flex items-start gap-3 sm:gap-4">
              {candidate.profile_photo ? (
                <img 
                  src={candidate.profile_photo} 
                  alt={candidate.full_name} 
                  className="h-12 w-12 sm:h-16 sm:w-16 rounded-full object-cover border-2 border-white shadow-sm shrink-0" 
                />
              ) : (
                <div className="h-12 w-12 sm:h-16 sm:w-16 rounded-full bg-[#3B00FF] text-white font-black text-base sm:text-xl flex items-center justify-center border-2 border-white shadow-sm shrink-0">
                  {candidate.initials || candidate.full_name?.charAt(0) || 'C'}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                  <h3 className="text-sm sm:text-lg font-black text-slate-900 truncate">{candidate.full_name || 'Candidate Name'}</h3>
                  <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] sm:text-[10px] font-black shrink-0">
                    {candidate.profile_completion ?? 0}% Complete
                  </span>
                </div>
                {candidate.headline ? (
                  <p className="text-xs font-black text-[#3B00FF] mt-0.5 truncate">{candidate.headline}</p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-1.5 sm:mt-2 text-xs font-bold text-slate-600">
                  {candidate.location ? (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate max-w-[130px] sm:max-w-none">{candidate.location}</span>
                    </span>
                  ) : null}
                  {candidate.email ? (
                    <span className="flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate max-w-[150px] sm:max-w-none">{candidate.email}</span>
                    </span>
                  ) : null}
                  {candidate.phone ? (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>{candidate.phone}</span>
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Direct Contact Bar (PRD Section 7.2 & 25) */}
            <div className="pt-2.5 sm:pt-3 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
              {candidate.phone && (
                <a
                  href={`tel:${candidate.phone}`}
                  className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors shadow-2xs"
                >
                  <Phone className="h-3.5 w-3.5 text-emerald-600" />
                  Call
                </a>
              )}
              {candidate.phone && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors shadow-2xs"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#25D366]" />
                  WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => setIsMessageModalOpen(true)}
                className="w-full sm:w-auto justify-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#3B00FF] hover:bg-indigo-50/50 transition-colors shadow-2xs cursor-pointer"
              >
                <Send className="h-3.5 w-3.5 text-[#3B00FF]" />
                Messages{unreadCount > 0 ? ` (${unreadCount} new)` : ''}
              </button>
              {(application.offer || ['SHORTLISTED', 'INTERVIEW', 'SELECTED'].includes(normalizedStatus)) && (
                <button
                  type="button"
                  onClick={() => setIsOfferOpen(true)}
                  className="w-full sm:w-auto justify-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#3B00FF] hover:bg-indigo-50/50 transition-colors shadow-2xs cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5 text-[#3B00FF]" />
                  {application.offer ? `Offer: ${OFFER_LABEL[application.offer.status]}` : 'Send Offer'}
                </button>
              )}
            </div>
          </div>

          {/* PRD Application Stage Progression (Section 24) */}
          <div className="space-y-3 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-3.5 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-400">Application Pipeline Stage</span>
              <ApplicationStatusBadge status={currentStatus} />
            </div>

            {/* Stepper Visualizer */}
            <div className="grid grid-cols-5 gap-1 pt-2">
              {steps.map((st, idx) => {
                const state = getStepStatus(st.key);
                return (
                  <div key={st.key} className="flex flex-col items-center text-center space-y-1">
                    <div 
                      className={`h-2 sm:h-2.5 w-full rounded-full transition-colors ${
                        state === 'completed' ? 'bg-[#3B00FF]' : 
                        state === 'current' ? 'bg-[#3B00FF] ring-2 ring-[#3B00FF]/30' : 
                        'bg-slate-200'
                      }`} 
                    />
                    <span className={`text-[8.5px] sm:text-[10px] font-black leading-tight break-words hyphens-auto ${
                      state === 'current' ? 'text-[#3B00FF]' : 
                      state === 'completed' ? 'text-slate-800' : 
                      'text-slate-400'
                    }`}>
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED'].includes(normalizedStatus) && (
            <SlotsWaitingNotice applicationId={application.id} refreshKey={slotsVersion} />
          )}

          {/* Hiring Decision & Action (தேர்வு நடவடிக்கை) */}
          <div className="space-y-3 bg-slate-50 rounded-2xl sm:rounded-3xl border border-slate-200 p-3.5 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#3B00FF] shrink-0" />
                <span>Hiring Decision & Action</span>
              </h4>
              <span className="text-[10px] font-bold text-slate-400">Update stage & notify candidate</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 sm:gap-2.5 pt-1">
              {/* 1. Mark as Under Review */}
              <button
                type="button"
                onClick={() => onUpdateStatus(application.id, 'UNDER_REVIEW')}
                {...moveProps('UNDER_REVIEW')}
                className={`${OFF} p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center sm:flex-col sm:items-start justify-between sm:justify-start gap-2 ${
                  (normalizedStatus === 'UNDER_REVIEW') 
                    ? 'bg-amber-100 border-amber-300 text-amber-950 font-black shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-800 hover:border-amber-300 hover:bg-amber-50/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-amber-600 shrink-0" />
                  <span className="text-xs font-black">Under Review</span>
                </div>
                <p className="text-[10px] font-bold text-slate-500 text-right sm:text-left">Examine profile & resume</p>
              </button>

              {/* 2. Shortlist */}
              <button
                type="button"
                onClick={() => onUpdateStatus(application.id, 'SHORTLISTED')}
                {...moveProps('SHORTLISTED')}
                className={`${OFF} p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center sm:flex-col sm:items-start justify-between sm:justify-start gap-2 ${
                  (normalizedStatus === 'SHORTLISTED') 
                    ? 'bg-indigo-100 border-indigo-300 text-[#3B00FF] font-black shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-[#3B00FF] shrink-0" />
                  <span className="text-xs font-black">Shortlist</span>
                </div>
                <p className="text-[10px] font-bold text-slate-500 text-right sm:text-left">Move to qualified pool</p>
              </button>

              {/* 3. Schedule Interview */}
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(true)}
                {...moveProps('INTERVIEW')}
                className={`${OFF} p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center sm:flex-col sm:items-start justify-between sm:justify-start gap-2 ${
                  (normalizedStatus === 'INTERVIEW') 
                    ? 'bg-purple-100 border-purple-300 text-[#3B00FF] font-black shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-800 hover:border-purple-300 hover:bg-purple-50/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#3B00FF] shrink-0" />
                  <span className="text-xs font-black">Schedule Interview</span>
                </div>
                <p className="text-[10px] font-bold text-slate-500 text-right sm:text-left">Fixed time, or let them pick</p>
              </button>

              {/* 4. Select / Offer */}
              <button
                type="button"
                onClick={() => setIsSelectConfirmOpen(true)}
                {...moveProps('SELECTED')}
                className={`${OFF} p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center sm:flex-col sm:items-start justify-between sm:justify-start gap-2 ${
                  (normalizedStatus === 'SELECTED') 
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-950 font-black shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="text-xs font-black">Select Candidate</span>
                </div>
                <p className="text-[10px] font-bold text-slate-500 text-right sm:text-left">Extend job offer / hire</p>
              </button>

              {/* 5. Reject */}
              <button
                type="button"
                onClick={() => onUpdateStatus(application.id, 'REJECTED')}
                {...moveProps('REJECTED')}
                className={`${OFF} p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center sm:flex-col sm:items-start justify-between sm:justify-start gap-2 ${
                  (normalizedStatus === 'REJECTED') 
                    ? 'bg-red-100 border-red-300 text-red-950 font-black shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-800 hover:border-red-300 hover:bg-red-50/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                  <span className="text-xs font-black">Reject</span>
                </div>
                <p className="text-[10px] font-bold text-slate-500 text-right sm:text-left">Close application</p>
              </button>
            </div>
          </div>

          <CandidateInterviewFeedbackCard
            key={`${application.id}-${currentStatus}`}
            applicationId={application.id}
            onChanged={(summary) => onFeedbackChanged?.(application.id, summary)}
          />

          {/* Resume Card with Interactive Preview (PRD Section 7.1 & 23) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Candidate Resume</h4>
              {resumeUrl && (
                <span className="text-[11px] font-black text-emerald-600 flex items-center gap-1 shrink-0">
                  <CheckCircle2 className="h-3 w-3" />
                  Verified Attachment
                </span>
              )}
            </div>

            {resumeUrl ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs hover:border-[#3B00FF]/40 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5 text-red-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h5 className="text-xs font-black text-slate-900 truncate">
                      {resumeFilename || 'Resume'}
                    </h5>
                    <p className="text-[10px] font-bold text-slate-500 truncate">PDF Document • Primary Candidate Resume</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsPreviewResumeOpen(true)}
                    className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 text-[#3B00FF] text-xs font-black hover:bg-indigo-100 transition-colors cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview Resume
                  </button>
                  <a
                    href={resumeUrl}
                    target="_blank"
                    rel="noreferrer"
                    download
                    className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 text-center">
                <p className="text-xs font-bold text-slate-500">
                  No resume attached for this application.
                </p>
              </div>
            )}
          </div>

          {/* Candidate Skills Pill Grid */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Candidate Skills</h4>
            {candidate.skills && candidate.skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {candidate.skills.map((sk, i) => (
                  <span 
                    key={i} 
                    className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-450 italic py-1">No skills listed by candidate.</p>
            )}
          </div>

          {/* Candidate Work Experiences */}
          {candidate.experiences && candidate.experiences.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Work Experience</h4>
              <div className="space-y-2.5">
                {candidate.experiences.map((exp, idx) => (
                  <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-black text-slate-900">{exp.roleTitle}</h5>
                      <span className="text-[10px] font-bold text-slate-500">{exp.period}</span>
                    </div>
                    <p className="text-[11px] font-bold text-[#3B00FF]">{exp.companyName}</p>
                    {exp.description && (
                      <p className="text-[11px] font-semibold text-slate-600 mt-1">{exp.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Candidate Education */}
          {candidate.education && candidate.education.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Education</h4>
              <div className="space-y-2">
                {candidate.education.map((edu, idx) => (
                  <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-black text-slate-900">{edu.degree}</h5>
                      <span className="text-[10px] font-bold text-slate-500">{edu.year}</span>
                    </div>
                    <p className="text-[11px] font-bold text-slate-600">{edu.institution}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Candidate Cover Note */}
          {application.candidate_note && (
            <div className="space-y-2">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Candidate Remarks</h4>
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-3.5 text-xs font-medium text-slate-700 italic">
                "{application.candidate_note}"
              </div>
            </div>
          )}

          {/* Internal Recruiter Notes */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Internal Recruiter Notes</h4>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full w-fit">
                🔒 Confidential • Only HR can see
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-400">
              Private evaluation notes for HR team use. Candidate cannot see this.
            </p>
            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea 
                rows={2}
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Add confidential evaluation notes for this candidate (e.g., salary expectation, round feedback)..."
                className="w-full rounded-2xl border border-slate-200 p-3 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#3B00FF]"
              />
              {noteError && <p className="text-xs font-bold text-rose-700">{noteError}</p>}
              <button
                type="submit"
                disabled={isSavingNote}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSavingNote ? 'Saving...' : 'Save Internal Note'}
              </button>
            </form>

            {notesList.length > 0 && (
              <div className="space-y-2 pt-2 divide-y divide-slate-100">
                {notesList.map((n, i) => (
                  <div key={n.id || i} className="pt-2 text-xs font-medium text-slate-700">
                    <p>{n.text}</p>
                    <span className="text-[10px] text-slate-400 font-bold block mt-0.5">
                      {n.author ? `${n.author} • ` : ''}{new Date(n.date).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500">
            Job ID: <span className="font-mono text-slate-800">#{job.id || '-'}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Close Evaluation
          </button>
        </div>

      </div>

      {/* ================= MODAL 1: RESUME PREVIEW MODAL ================= */}
      {isPreviewResumeOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden animate-scaleUp">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">{resumeFilename || 'Candidate Resume'}</h3>
                  <span className="text-[10px] font-bold text-slate-500">{candidate.full_name} • Candidate Verified Document</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  download
                  className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-black flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setIsPreviewResumeOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 relative">
              <iframe
                src={`${resumeUrl}#toolbar=0`}
                title="Resume Preview"
                className="w-full h-full border-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: SCHEDULE INTERVIEW MODAL ================= */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[90vh] overflow-y-auto animate-scaleUp">
            <div className="flex items-start justify-between border-b border-slate-150 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-[#3B00FF] tracking-wider">Interview Setup</span>
                <h3 className="text-lg font-black text-slate-900">Schedule Candidate Interview</h3>
                <p className="text-xs font-bold text-slate-500">Candidate: {candidate.full_name} • {job.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ScheduleModeToggle
              mode="fixed"
              onChange={() => { setIsScheduleModalOpen(false); setIsSlotsModalOpen(true); }}
            />

            <form onSubmit={handleConfirmSchedule} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Interview Round Title</label>
                <input
                  type="text"
                  value={interviewRound}
                  placeholder="e.g. Technical Round 1"
                  onChange={(e) => setInterviewRound(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Interview Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {['ONLINE', 'IN_PERSON', 'PHONE'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setInterviewType(m)}
                      className={`py-2 px-3 rounded-xl border text-xs font-black transition-colors cursor-pointer ${
                        interviewType === m 
                          ? 'bg-[#3B00FF] text-white border-[#3B00FF]' 
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {m === 'ONLINE' ? 'Online Meet' : m === 'IN_PERSON' ? 'In-Person' : 'Phone Call'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Date</label>
                  <input
                    type="date"
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Time & AM/PM</label>
                  <ClockTimePicker
                    value={interviewTime}
                    onChange={(newTime) => setInterviewTime(newTime)}
                  />
                </div>
              </div>

              {interviewType === 'ONLINE' && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Google Meet / Video Link</label>
                  <input
                    type="url"
                    value={meetingLink}
                    onChange={(e) => setMeetingLink(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF]"
                  />
                </div>
              )}

              {interviewType === 'IN_PERSON' && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Office Location Address</label>
                  <input
                    type="text"
                    value={officeLocation}
                    onChange={(e) => setOfficeLocation(e.target.value)}
                    placeholder="e.g. Office Campus, Tambaram, Chennai"
                    required
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF]"
                  />
                </div>
              )}

              {interviewType === 'PHONE' && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Candidate Phone Number</label>
                  <input
                    type="tel"
                    value={interviewPhone || candidate.phone || ''}
                    onChange={(e) => setInterviewPhone(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    required
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF]"
                  />
                </div>
              )}

              {scheduleError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {scheduleError}
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Instructions for Candidate</label>
                <textarea
                  rows={2}
                  value={interviewNotes}
                  onChange={(e) => setInterviewNotes(e.target.value)}
                  placeholder="e.g. Please keep your resume and ID proof ready..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isScheduling}
                  className="px-5 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isScheduling ? 'Scheduling...' : 'Confirm & Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 3: CHAT AND INTERVIEW TIMES ================= */}
      {isMessageModalOpen && (
        <ChatModal
          side="recruiter"
          applicationId={application.id}
          title={candidate.full_name || 'Candidate'}
          subtitle={job.title}
          onClose={() => setIsMessageModalOpen(false)}
          onRead={onMessagesRead ? () => onMessagesRead(application.id) : undefined}
        />
      )}
      {isOfferOpen && (
        <OfferModal
          applicationId={application.id}
          candidateName={candidate.full_name || 'The candidate'}
          onClose={() => setIsOfferOpen(false)}
          onChanged={(change) => onOfferChanged?.(application.id, change)}
        />
      )}
      {isSlotsModalOpen && (
        <InterviewSlotsModal
          applicationId={application.id}
          candidateName={candidate.full_name || 'The candidate'}
          onClose={() => { setIsSlotsModalOpen(false); setSlotsVersion((v) => v + 1); }}
          onSwitchToFixed={() => { setIsSlotsModalOpen(false); setSlotsVersion((v) => v + 1); setIsScheduleModalOpen(true); }}
        />
      )}

      {/* ================= MODAL 4: CONFIRM SELECT / HIRE ================= */}
      {isSelectConfirmOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-sm p-6 space-y-4 text-center animate-scaleUp">
            <div className="h-14 w-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <UserCheck className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">Select & Hire Candidate?</h3>
              <p className="text-xs font-semibold text-slate-600 mt-1">
                This will mark <span className="font-bold text-slate-900">{candidate.full_name}</span> as <span className="text-emerald-700 font-bold">Selected</span> for the role of <span className="font-bold text-slate-900">{job.title}</span>.
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsSelectConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSelect}
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black hover:bg-emerald-700 shadow-md shadow-emerald-600/20 cursor-pointer"
              >
                Yes, Select Candidate
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
