import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Send, XCircle, RotateCcw, Copy, BookmarkPlus } from 'lucide-react';
import { saveJobTemplate } from '../../../services/engagementService';
import RecruiterJobShare from './RecruiterJobShare';
import { closeRecruiterJob, submitRecruiterJob, getRecruiterJobForEdit } from '../../../services/recruiter/recruiterJobsService';

const BASE = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50';
const PRIMARY = `${BASE} text-indigo-600 bg-indigo-50 hover:bg-indigo-100`;
const DANGER = `${BASE} text-rose-700 bg-rose-50 hover:bg-rose-100`;

export default function RecruiterJobActions({ job, isExpired, onJobChanged }) {
  const navigate = useNavigate();
  const [isBusy, setIsBusy] = useState(false);

  // Drafts that never reached the server have a temporary id and nothing to act on.
  if (!/^\d+$/.test(String(job.id))) return null;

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
      alert(res.message);
      return;
    }
    await onJobChanged?.();
  };

  const handleClose = () => {
    if (window.confirm(`Close "${job.title}"? Candidates will no longer be able to apply.`)) {
      run(closeRecruiterJob);
    }
  };

  // A repost or duplicate is a new posting that starts from this job, with a new deadline.
  const handleRepost = async () => {
    setIsBusy(true);
    const res = await getRecruiterJobForEdit(job.id);
    setIsBusy(false);
    if (!res.success) {
      alert(res.message);
      return;
    }
    sessionStorage.setItem('tnjobz_wizard_job_details', JSON.stringify({ ...res.data.form, deadline: '' }));
    navigate('/recruiter/jobs/create', { state: { keepDraft: true } });
  };

  const handleSaveTemplate = async () => {
    const name = window.prompt('Template name', job.title);
    if (!name?.trim()) return;
    setIsBusy(true);
    const loaded = await getRecruiterJobForEdit(job.id);
    const res = loaded.success ? await saveJobTemplate(name.trim(), loaded.data.form) : loaded;
    setIsBusy(false);
    alert(res.success ? 'Template saved. You can pick it when you post a new job.' : res.message);
  };

  const templateButton = (
    <button type="button" onClick={handleSaveTemplate} disabled={isBusy} className={PRIMARY}>
      <BookmarkPlus className="h-3.5 w-3.5" />
      <span>Save Template</span>
    </button>
  );

  if (isOver) {
    return (
      <>
        <button type="button" onClick={handleRepost} disabled={isBusy} className={PRIMARY}>
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Repost</span>
        </button>
        {templateButton}
      </>
    );
  }

  return (
    <>
      {job.can_share && <RecruiterJobShare job={job} className={PRIMARY} />}
      <button type="button" onClick={() => navigate(`/recruiter/jobs/${job.id}/edit`)} disabled={isBusy} className={PRIMARY}>
        <Pencil className="h-3.5 w-3.5" />
        <span>Edit</span>
      </button>
      {canSubmit && (
        <button type="button" onClick={() => run(submitRecruiterJob)} disabled={isBusy} className={PRIMARY}>
          <Send className="h-3.5 w-3.5" />
          <span>{status === 'REJECTED' ? 'Resubmit' : 'Submit'}</span>
        </button>
      )}
      <button type="button" onClick={handleRepost} disabled={isBusy} className={PRIMARY} title="Start a new job from this one">
        <Copy className="h-3.5 w-3.5" />
        <span>Duplicate</span>
      </button>
      {templateButton}
      {canClose && (
        <button type="button" onClick={handleClose} disabled={isBusy} className={DANGER}>
          <XCircle className="h-3.5 w-3.5" />
          <span>Close</span>
        </button>
      )}
    </>
  );
}
