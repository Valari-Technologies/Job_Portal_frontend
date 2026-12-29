import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, HelpCircle, Trash2, X } from 'lucide-react';
import { registerDialogHost } from '../../utils/dialog';

const TONES = {
  info: { box: 'bg-indigo-50 border-indigo-200 text-[#3B00FF]', Icon: AlertCircle },
  success: { box: 'bg-emerald-50 border-emerald-200 text-emerald-600', Icon: CheckCircle2 },
  warning: { box: 'bg-amber-50 border-amber-200 text-amber-600', Icon: AlertCircle },
  danger: { box: 'bg-rose-50 border-rose-200 text-rose-600', Icon: Trash2 },
  question: { box: 'bg-indigo-50 border-indigo-200 text-[#3B00FF]', Icon: HelpCircle },
};

const SUCCESS_WORDS = /\b(success|successfully|saved|published|updated|copied|sent|deleted|removed|created)\b/i;
const FAIL_WORDS = /\b(fail|failed|error|unable|could not|couldn't|cannot|can't|invalid|denied|not )\b/i;

function pickTone(d) {
  if (d.tone) return d.tone;
  if (d.kind === 'confirm') return d.danger ? 'danger' : 'question';
  if (d.kind === 'prompt') return 'question';
  if (FAIL_WORDS.test(d.message)) return 'warning';
  if (SUCCESS_WORDS.test(d.message)) return 'success';
  return 'info';
}

// One dialog at a time; extra requests wait in line.
export default function DialogHost() {
  const [queue, setQueue] = useState([]);
  const [text, setText] = useState('');
  const inputRef = useRef(null);
  const current = queue[0];

  useEffect(() => registerDialogHost((req) => setQueue((q) => [...q, req])), []);

  useEffect(() => {
    if (current?.kind === 'prompt') {
      setText(current.defaultValue || '');
      setTimeout(() => inputRef.current?.select(), 0);
    }
  }, [current]);

  const finish = (value) => {
    if (!current) return;
    current.resolve(value);
    setQueue((q) => q.slice(1));
  };

  const cancel = () => finish(current.kind === 'confirm' ? false : current.kind === 'prompt' ? null : true);
  const accept = () => finish(current.kind === 'prompt' ? text : true);

  useEffect(() => {
    if (!current) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') cancel();
      else if (e.key === 'Enter' && current.kind !== 'prompt') accept();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!current) return null;
  const { box, Icon } = TONES[pickTone(current)] || TONES.info;
  const asksChoice = current.kind !== 'alert';
  const title =
    current.title ||
    (current.kind === 'confirm' ? 'Please confirm' : current.kind === 'prompt' ? 'Enter a value' : 'Notice');

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 font-sans animate-fadeIn">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={cancel} />
      <div
        role="dialog" data-dialog-host
        aria-modal="true"
        aria-labelledby="app-dialog-title"
        data-app-dialog={current.kind}
        className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 max-w-md w-full mx-4 space-y-5 z-10 animate-scaleUp"
      >
        <button
          type="button"
          onClick={cancel}
          aria-label="Close dialog"
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className={`mx-auto h-16 w-16 rounded-2xl border flex items-center justify-center shadow-xs ${box}`}>
          <Icon className="h-8 w-8" />
        </div>

        <div className="space-y-2 text-center">
          <h3 id="app-dialog-title" className="text-xl font-black text-slate-900 tracking-tight">{title}</h3>
          <p className="text-xs font-semibold text-slate-600 leading-relaxed px-2 whitespace-pre-line break-words">
            {current.message}
          </p>
        </div>

        {current.kind === 'prompt' && (
          <input
            ref={inputRef}
            autoFocus
            value={text}
            placeholder={current.placeholder || ''}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') accept();
            }}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3B00FF]/30 focus:border-[#3B00FF]"
          />
        )}

        <div className="flex items-center gap-3 pt-1">
          {asksChoice && (
            <button
              type="button"
              onClick={cancel}
              className="flex-1 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-extrabold text-slate-700 transition-colors cursor-pointer min-h-[44px]"
            >
              {current.cancelLabel || 'Cancel'}
            </button>
          )}
          <button
            type="button"
            autoFocus={current.kind !== 'prompt'}
            onClick={accept}
            className={`flex-1 py-3 px-5 rounded-xl text-white text-xs font-extrabold shadow-md transition-all cursor-pointer min-h-[44px] ${
              current.danger
                ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/25'
                : 'bg-[#3B00FF] hover:bg-[#3000E0] shadow-[#3B00FF]/25'
            }`}
          >
            {current.confirmLabel || (current.kind === 'alert' ? 'OK' : current.kind === 'prompt' ? 'Save' : 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
