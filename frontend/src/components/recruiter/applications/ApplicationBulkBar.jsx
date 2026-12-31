import { useState } from 'react';
import SavedReplies from '../../shared/SavedReplies';

export default function ApplicationBulkBar({ total, selectedCount, onToggleAll, onClear, onBulkStatus, onBulkMessage, isBusy, notice }) {
  const [confirmReject, setConfirmReject] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [message, setMessage] = useState('');

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    if (await onBulkMessage(message.trim())) {
      setMessage('');
      setIsWriting(false);
    }
  };

  const apply = (status) => {
    setConfirmReject(false);
    onBulkStatus(status);
  };

  return (
    <div className="space-y-3">
      {notice && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {total > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedCount === total}
              onChange={() => { setConfirmReject(false); onToggleAll(); }}
              className="h-4 w-4 accent-[#3B00FF] cursor-pointer"
            />
            {selectedCount ? `${selectedCount} selected` : `Select all (${total})`}
          </label>

          {selectedCount > 0 && (confirmReject ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-600">
                Reject {selectedCount} applicant(s)? They will be informed.
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => apply('REJECTED')}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-black hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                Yes, Reject
              </button>
              <button
                type="button"
                onClick={() => setConfirmReject(false)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => apply('UNDER_REVIEW')}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-amber-700 text-xs font-black hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Under Review
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => apply('SHORTLISTED')}
                className="px-4 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] transition-colors cursor-pointer disabled:opacity-50"
              >
                {isBusy ? 'Updating...' : 'Shortlist'}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmReject(true)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-red-600 text-xs font-black hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setIsWriting((open) => !open)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-[#3B00FF] text-xs font-black hover:bg-indigo-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Message
              </button>
              <button
                type="button"
                onClick={onClear}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Clear
              </button>
            </div>
          ))}
        </div>
      )}

      {isWriting && selectedCount > 0 && (
        <form onSubmit={sendMessage} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <label className="block text-xs font-bold text-slate-700">
            Message to {selectedCount} applicant(s). Each one receives it privately.
            <textarea
              rows={3}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#3B00FF]"
              placeholder="Type your message..."
            />
          </label>
          <SavedReplies text={message} onPick={setMessage} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIsWriting(false)} className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer">Cancel</button>
            <button type="submit" disabled={isBusy || !message.trim()} className="px-4 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer disabled:opacity-50">
              {isBusy ? 'Sending...' : 'Send Message'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
