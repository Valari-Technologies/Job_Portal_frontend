import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Send, XCircle, RotateCcw, Copy, BookmarkPlus, Eye, MoreVertical, Users, CloudUpload, Trash2 } from 'lucide-react';
import { saveJobTemplate } from '../../../services/engagementService';
import RecruiterJobShare from './RecruiterJobShare';
import { closeRecruiterJob, getRecruiterJobCloseImpact, submitRecruiterJob, getRecruiterJobForEdit, isLocalOnlyJob, removeLocalRecruiterJob, retryLocalRecruiterJob } from '../../../services/recruiter/recruiterJobsService';
import { showAlert, showConfirm, showPrompt } from '../../../utils/dialog';

const BASE = 'w-full flex items-center gap-2 text-left px-3.5 py-2 transition-colors cursor-pointer disabled:opacity-50';
const ITEM = `${BASE} hover:bg-indigo-50 hover:text-indigo-600`;
const DANGER = `${BASE} text-red-600 border-t border-slate-100 hover:bg-red-50`;

export default function RecruiterJobActions({ job, isExpired, onJobChanged, onViewDetails }) {
  const navigate = useNavigate();
  const [isBusy, setIsBusy] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const toggleRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    // On the last card the menu can reach below the screen.
    dropdownRef.current?.scrollIntoView({ block: 'nearest' });
    const handlePointer = (e) => {
      if (!menuRef.current?.contains(e.target)) setIsOpen(false);
    };
    const handleKey = (e) => {
      if (e.key !== 'Escape') return;
      setIsOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('focusin', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
    document.removeEventListener('focusin', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  // Drafts that never reached the server have a temporary id, so they can only be viewed.
  const isSaved = /^\d+$/.test(String(job.id));
  const isLocal = isLocalOnlyJob(job);

  const status = String(job.status || '').toUpperCase().replace(/\s+/g, '_');
  // A draft or rejected job with an old deadline can still be edited and given a new one.
  const isUnposted = status === 'DRAFT' || status === 'REJECTED';
  const isOver = status === 'CLOSED' || status === 'EXPIRED' || (isExpired && !isUnposted);
  const canSubmit = isUnposted;
  const canClose = !isOver && (status === 'PUBLISHED' || status === 'PENDING_REVIEW');

  const run = async (action) => {
    setIsBusy(true);
    const res = await action(job.id);
    setIsBusy(false);
    if (!res.success) {
      showAlert(res.message);
      return;
    }
    await onJobChanged?.();
  };

  const handleSaveToServer = async () => {
    setIsBusy(true);
    const res = await retryLocalRecruiterJob(job);
    setIsBusy(false);
    if (!res.success) {
      showAlert(res.message);
      return;
    }
    showAlert('Saved to the server. You can now edit and submit it.');
    await onJobChanged?.();
  };

  const handleDeleteLocal = async () => {
    if (!await showConfirm(`Delete "${job.title}" from this device? It was never saved to the server.`, { title: 'Delete this draft?', confirmLabel: 'Delete', danger: true })) return;
    removeLocalRecruiterJob(job.id);
    await onJobChanged?.();
  };

  const handleClose = async () => {
    setIsBusy(true);
    const impact = await getRecruiterJobCloseImpact(job.id);
    setIsBusy(false);
    const waiting = impact.success ? impact.data.waiting : 0;
    const told = waiting ? ` ${waiting} waiting applicant(s) will be informed by email and notification.` : '';
    if (await showConfirm(`Close "${job.title}"? Candidates will no longer be able to apply.${told}`, { title: 'Close this job?', confirmLabel: 'Close job', danger: true })) {
      run(closeRecruiterJob);
    }
  };

  // A repost or duplicate is a new posting that starts from this job, with a new deadline.
  const handleRepost = async () => {
    setIsBusy(true);
    const res = await getRecruiterJobForEdit(job.id);
    setIsBusy(false);
    if (!res.success) {
      showAlert(res.message);
      return;
    }
    sessionStorage.setItem('tnjobz_wizard_job_details', JSON.stringify({ ...res.data.form, deadline: '' }));
    navigate('/recruiter/jobs/create', { state: { keepDraft: true } });
  };

  const handleSaveTemplate = async () => {
    const name = await showPrompt('Give this job template a name.', { title: 'Save as template', defaultValue: job.title });
    if (!name?.trim()) return;
    setIsBusy(true);
    const loaded = await getRecruiterJobForEdit(job.id);
    const res = loaded.success ? await saveJobTemplate(name.trim(), loaded.data.form) : loaded;
    setIsBusy(false);
    showAlert(res.success ? 'Template saved. You can pick it when you post a new job.' : res.message);
  };

  // Closing is deferred so a clicked share link is still on the page when the browser follows it.
  // "Copy link" keeps the menu open so that "Copied" can be seen.
  const closeAfterChoice = (e) => {
    const item = e.target.closest('button, a');
    if (item && !item.dataset.keepOpen) setTimeout(() => setIsOpen(false), 0);
  };

  const templateButton = (
    <button type="button" onClick={handleSaveTemplate} disabled={isBusy} className={ITEM}>
      <BookmarkPlus className="h-3.5 w-3.5" />
      <span>Save Template</span>
    </button>
  );

  return (
    <div ref={menuRef} className="relative">
      <button
        ref={toggleRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        disabled={isBusy}
        aria-label={`Actions for ${job.title}`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        className="p-1.5 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer disabled:opacity-50"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {isOpen && (
        <div
          ref={dropdownRef}
          onClick={closeAfterChoice}
          className="absolute right-0 top-8 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-30 scroll-mb-4 text-xs font-bold text-slate-700"
        >
          <button type="button" onClick={onViewDetails} className={ITEM}>
            <Eye className="h-3.5 w-3.5" />
            <span>View Details</span>
          </button>

          {isLocal && (
            <>
              {job._retry && (
                <button type="button" onClick={handleSaveToServer} disabled={isBusy} className={ITEM}>
                  <CloudUpload className="h-3.5 w-3.5" />
                  <span>Save to Server</span>
                </button>
              )}
              <button type="button" onClick={handleDeleteLocal} disabled={isBusy} className={DANGER}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Draft</span>
              </button>
            </>
          )}

          {isSaved && isOver && (
            <>
              <button type="button" onClick={handleRepost} disabled={isBusy} className={ITEM}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Repost</span>
              </button>
              {templateButton}
            </>
          )}

          {isSaved && !isOver && (
            <>
              <button type="button" onClick={() => navigate(`/recruiter/jobs/${job.id}/edit`)} disabled={isBusy} className={ITEM}>
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
              {canSubmit && (
                <button type="button" onClick={() => run(submitRecruiterJob)} disabled={isBusy} className={ITEM}>
                  <Send className="h-3.5 w-3.5" />
                  <span>{status === 'REJECTED' ? 'Resubmit' : 'Submit'}</span>
                </button>
              )}
              <button type="button" onClick={handleRepost} disabled={isBusy} className={ITEM} title="Start a new job from this one">
                <Copy className="h-3.5 w-3.5" />
                <span>Duplicate</span>
              </button>
              {templateButton}
              {status === 'PUBLISHED' && (
                <button type="button" onClick={() => navigate(`/recruiter/candidate-search?suggest=${job.id}`)} className={ITEM}>
                  <Users className="h-3.5 w-3.5" />
                  <span>Suggested Candidates</span>
                </button>
              )}
              {job.can_share && <RecruiterJobShare job={job} className={ITEM} />}
              {canClose && (
                <button type="button" onClick={handleClose} disabled={isBusy} className={DANGER}>
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Close</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
