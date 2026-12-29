// Two ways to book an interview, switchable inside the Schedule Interview window.
const OPTIONS = [
  { value: 'fixed', label: "I'll set the time", hint: 'One date and time you choose' },
  { value: 'candidate', label: 'Let candidate choose', hint: 'Offer a few times, they pick one' },
];

export default function ScheduleModeToggle({ mode, onChange }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="How to set the interview time">
      {OPTIONS.map((option) => {
        const active = option.value === mode;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => { if (!active) onChange(option.value); }}
            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
              active
                ? 'bg-[#3B00FF] border-[#3B00FF] text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="block text-xs font-black">{option.label}</span>
            <span className={`block text-[10px] font-bold ${active ? 'text-indigo-100' : 'text-slate-500'}`}>{option.hint}</span>
          </button>
        );
      })}
    </div>
  );
}
