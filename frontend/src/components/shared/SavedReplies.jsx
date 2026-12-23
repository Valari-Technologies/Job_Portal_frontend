import { useState, useEffect } from 'react';
import { fetchSavedReplies, createSavedReply, updateSavedReply, deleteSavedReply } from '../../services/engagementService';
import { showConfirm, showPrompt } from '../../utils/dialog';

const LINK = 'text-[11px] font-black cursor-pointer disabled:opacity-50';
const byTitle = (a, b) => a.title.localeCompare(b.title);

// Pick, save, change and delete the recruiter's saved messages next to a message box.
export default function SavedReplies({ text, onPick, maxLength = 2000 }) {
  const [replies, setReplies] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSavedReplies().then((res) => {
      if (!active) return;
      if (res.success) setReplies(res.data.replies);
      else setError(res.message);
    });
    return () => { active = false; };
  }, []);

  const selected = replies?.find((r) => String(r.id) === selectedId);
  const typed = text.trim();

  const run = async (request, onDone) => {
    setIsBusy(true);
    setError('');
    const res = await request;
    setIsBusy(false);
    if (res.success) onDone(res.data);
    else setError(res.message);
  };

  const pick = (id) => {
    setSelectedId(id);
    setError('');
    const reply = replies.find((r) => String(r.id) === id);
    if (!reply) return;
    if (reply.text.length > maxLength) {
      setError(`This reply is longer than the ${maxLength} characters allowed here.`);
      return;
    }
    onPick(reply.text);
  };

  const save = async () => {
    const title = await showPrompt('Name for this reply (for example "Interview invite").', { title: 'Save reply', placeholder: 'Interview invite' });
    if (!title?.trim()) return;
    run(createSavedReply(title.trim(), typed), (reply) => {
      setReplies((prev) => [...prev, reply].sort(byTitle));
      setSelectedId(String(reply.id));
    });
  };

  const update = () => run(updateSavedReply(selected.id, typed), (reply) => {
    setReplies((prev) => prev.map((r) => (r.id === reply.id ? reply : r)));
  });

  const remove = async () => {
    if (!await showConfirm(`Delete the saved reply "${selected.title}"?`, { title: 'Delete reply?', confirmLabel: 'Delete', danger: true })) return;
    const { id } = selected;
    run(deleteSavedReply(id), () => {
      setReplies((prev) => prev.filter((r) => r.id !== id));
      setSelectedId('');
    });
  };

  if (replies === null) {
    return error ? <p className="text-xs font-bold text-rose-700">{error}</p> : null;
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {replies.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => pick(e.target.value)}
            aria-label="Saved replies"
            className="flex-1 min-w-[9rem] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-[#3B00FF] cursor-pointer"
          >
            <option value="">Use a saved reply...</option>
            {replies.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
        )}
        <button type="button" disabled={isBusy || !typed} onClick={save} className={`${LINK} text-[#3B00FF] hover:underline`}>
          Save as reply
        </button>
        {selected && typed && typed !== selected.text && (
          <button type="button" disabled={isBusy} onClick={update} className={`${LINK} text-[#3B00FF] hover:underline`}>Update</button>
        )}
        {selected && (
          <button type="button" disabled={isBusy} onClick={remove} className={`${LINK} text-red-600 hover:underline`}>Delete</button>
        )}
      </div>
      <p className="text-[10px] font-semibold text-slate-400">{'{name}, {job} and {company} are filled in when you send.'}</p>
      {error && <p className="text-xs font-bold text-rose-700">{error}</p>}
    </div>
  );
}
