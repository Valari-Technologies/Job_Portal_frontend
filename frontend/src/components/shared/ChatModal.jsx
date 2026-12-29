import { useState, useEffect, useRef } from 'react';
import { Send, X } from 'lucide-react';
import SavedReplies from './SavedReplies';
import { fetchThread, sendThreadMessage } from '../../services/engagementService';
import useEscapeKey from '../../utils/useEscapeKey';

const REFRESH_MS = 10000;

// The conversation on one application, for either side ('recruiter' or 'candidate').
export default function ChatModal({ side, applicationId, title, subtitle, onClose, onRead }) {
  useEscapeKey(true, onClose);
  const [messages, setMessages] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const endRef = useRef(null);
  const onReadRef = useRef(onRead);

  useEffect(() => { onReadRef.current = onRead; }, [onRead]);

  useEffect(() => {
    let active = true;
    const load = () => fetchThread(side, applicationId).then((res) => {
      if (!active) return;
      if (res.success) {
        setMessages(res.data.messages);
        setError('');
        onReadRef.current?.();
      } else {
        setError(res.message);
      }
    });
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => { active = false; clearInterval(timer); };
  }, [side, applicationId]);

  const count = messages?.length || 0;
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'end' }); }, [count]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || isSending) return;
    setIsSending(true);
    setError('');
    const res = await sendThreadMessage(side, applicationId, text.trim());
    setIsSending(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setMessages(res.data.messages);
    setText('');
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-4 sm:p-6 space-y-3 max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between border-b border-slate-150 pb-3 gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-black text-slate-900 truncate">{title}</h3>
            {subtitle && <p className="text-xs font-bold text-slate-500 truncate">{subtitle}</p>}
          </div>
          <button type="button" aria-label="Close messages" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 min-h-[220px] pr-1">
          {messages === null && !error && <p className="text-xs font-bold text-slate-400">Loading messages...</p>}
          {messages?.length === 0 && <p className="text-xs font-bold text-slate-400">No messages yet. Start the conversation.</p>}
          {messages?.map((m) => (
            <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs font-semibold whitespace-pre-wrap break-words ${m.mine ? 'bg-[#3B00FF] text-white' : 'bg-slate-100 text-slate-800'}`}>
                {m.text}
                <span className={`block text-[10px] mt-1 ${m.mine ? 'text-indigo-100' : 'text-slate-400'}`}>
                  {new Date(m.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {error && <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{error}</p>}

        {side === 'recruiter' && <SavedReplies text={text} onPick={setText} />}

        <form onSubmit={send} className="flex items-end gap-2">
          <textarea
            rows={2}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message..."
            aria-label="Message"
            className="flex-1 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#3B00FF] resize-none"
          />
          <button
            type="submit"
            disabled={isSending || !text.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isSending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
