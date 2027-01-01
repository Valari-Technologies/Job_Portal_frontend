import { ExternalLink, Link2 } from 'lucide-react';

const INPUT = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF] disabled:bg-slate-50 disabled:text-slate-400';
const SMALL_BTN = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer';

/**
 * The meeting-link box for an online interview.
 * - The link is optional: it can be added later from the interview.
 * - "Create Meet link" opens a fresh Google Meet room to copy the link from.
 */
export default function MeetLinkField({
  value,
  onChange,
  label = 'Google Meet / Video Link',
  id = 'meet-link',
  disabled = false,
  showHint = true,
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-bold text-slate-700 block mb-1">
        {label} <span className="font-semibold text-slate-400">(optional)</span>
      </label>
      <input
        id={id}
        type="url"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="https://meet.google.com/abc-defg-hij"
        className={INPUT}
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <a
          href="https://meet.google.com/new"
          target="_blank"
          rel="noopener noreferrer"
          className={SMALL_BTN}
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Create Meet link</span>
        </a>
      </div>

      {showHint && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] font-semibold text-slate-500">
          <Link2 className="h-3.5 w-3.5 mt-px shrink-0" />
          <span>No link yet? Leave it empty and add it later from the Interviews page. The candidate is told when you add it.</span>
        </p>
      )}
    </div>
  );
}
