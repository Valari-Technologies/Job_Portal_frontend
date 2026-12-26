import { useState, useEffect, useCallback } from 'react';
import { fetchDeletionRequestsService, decideDeletionRequestService } from '../../../services/superAdmin/superAdminService';

// Admins cannot delete a recruiter. Their requests wait here for the Super Admin.
export default function DeletionRequests({ reloadKey, onToast, onDeleted }) {
  const [requests, setRequests] = useState([]);
  const [answering, setAnswering] = useState(null); // { item, decision }
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    fetchDeletionRequestsService().then((res) => { if (res.success) setRequests(res.results); });
  }, []);

  useEffect(() => { load(); }, [load, reloadKey]);

  useEffect(() => {
    if (!answering) return undefined;
    const closeOnEscape = (e) => { if (e.key === 'Escape' && !isSaving) setAnswering(null); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [answering, isSaving]);

  const open = (item, decision) => {
    setAnswering({ item, decision });
    setNote('');
    setError('');
  };

  const confirm = async () => {
    if (!answering || isSaving) return;
    const { item, decision } = answering;
    setIsSaving(true);
    const res = await decideDeletionRequestService(item.id, decision, note.trim());
    setIsSaving(false);
    if (!res.success) {
      setError(res.message);
      load();
      return;
    }
    setAnswering(null);
    setRequests((prev) => prev.filter((r) => r.id !== item.id));
    onToast(decision === 'APPROVED' ? `${item.company_name} deleted.` : `Delete request for ${item.company_name} rejected.`);
    if (decision === 'APPROVED') onDeleted();
  };

  if (!requests.length && !answering) return null;
  const approving = answering?.decision === 'APPROVED';

  return (
    <>
      {requests.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-white p-4 sm:p-5 shadow-2xs">
          <h3 className="text-base font-extrabold text-slate-900">Delete requests from Admins ({requests.length})</h3>
          <ul className="mt-2 divide-y divide-slate-100">
            {requests.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 break-words">
                    {item.company_name} <span className="font-semibold text-slate-500">· {item.employer_email}</span>
                  </p>
                  <p className="text-xs font-semibold text-slate-600 break-words">Reason: {item.reason}</p>
                  <p className="text-[11px] font-medium text-slate-500">
                    Asked by {item.requested_by_name} on {new Date(item.created_at).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => open(item, 'REJECTED')}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => open(item, 'APPROVED')}
                    className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-red-700 cursor-pointer"
                  >
                    Approve delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {answering && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => !isSaving && setAnswering(null)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl font-sans" role="alertdialog" aria-modal="true" aria-labelledby="answer-delete-title">
            <h3 id="answer-delete-title" className="text-lg font-extrabold text-slate-900">
              {approving ? 'Delete this employer?' : 'Reject this delete request?'}
            </h3>
            <p className="mt-2 text-sm font-semibold text-slate-600 break-words">
              {approving
                ? `${answering.item.company_name} will be removed from the platform and their account access will be revoked. This action cannot be undone.`
                : `${answering.item.company_name} stays active. The Admin will be told.`}
            </p>
            {!approving && (
              <div className="mt-3">
                <label htmlFor="reject-note" className="text-xs font-bold text-slate-700">Note to the Admin (optional)</label>
                <textarea
                  id="reject-note"
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:outline-none"
                />
              </div>
            )}
            {error && <p className="mt-3 text-xs font-bold text-red-600">{error}</p>}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setAnswering(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={confirm}
                className={`rounded-xl px-4 py-2.5 text-sm font-extrabold text-white cursor-pointer disabled:opacity-60 ${approving ? 'bg-red-600 hover:bg-red-700' : 'bg-teal-600 hover:bg-teal-700'}`}
              >
                {isSaving ? 'Saving...' : approving ? 'Delete' : 'Reject request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
