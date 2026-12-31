import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { resolveTypedSkill, skillKey, MAX_SKILLS } from '../../../utils/skillNames';
import { showAlert } from '../../../utils/dialog';

/**
 * One list of skills. Suggestions come from the skills the platform already has; anything
 * else the candidate types and adds with Enter stays on their own profile only.
 */
export default function CandidateSkillsInput({ value = [], onChange, catalog = [] }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);

  const suggestions = useMemo(() => {
    const taken = new Set(value.map(skillKey));
    const query = text.trim().toLowerCase();
    return catalog
      .filter((s) => !taken.has(skillKey(s.name)) && (!query || s.name.toLowerCase().includes(query)))
      .slice(0, 8);
  }, [catalog, value, text]);

  const add = async (raw) => {
    const typed = String(raw ?? text).trim();
    if (!typed) return;
    setOpen(false);
    if (value.length >= MAX_SKILLS) {
      showAlert(`You can add up to ${MAX_SKILLS} skills.`);
      return;
    }
    const name = await resolveTypedSkill(typed, { catalogNames: catalog.map((s) => s.name), current: value });
    if (name) onChange([...value, name]);
    setText('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {value.length === 0 && <p className="text-xs text-slate-400 italic py-1">No skills added yet</p>}
        {value.map((skill) => (
          <span key={skill} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100/90 border border-slate-200 text-xs font-extrabold text-slate-800">
            {skill}
            <button
              type="button"
              aria-label={`Remove ${skill}`}
              onClick={() => onChange(value.filter((s) => s !== skill))}
              className="text-slate-400 hover:text-slate-800 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
      </div>

      <div className="relative">
        <input
          type="text"
          aria-label="Add a skill"
          value={text}
          maxLength={60}
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Search or type a skill and press Enter"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#3B00FF]"
        />
        {open && suggestions.length > 0 && (
          <div className="absolute left-0 top-full mt-1.5 w-full bg-white border border-slate-200 rounded-xl shadow-lg z-20 max-h-52 overflow-y-auto p-1.5 space-y-0.5" onMouseDown={(e) => e.preventDefault()}>
            {suggestions.map((s) => (
              <button
                key={s.id || s.name}
                type="button"
                onClick={() => add(s.name)}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 cursor-pointer"
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="text-[11px] text-slate-400 font-medium">
        Pick a suggestion, or type your own skill and press Enter. Skills you type yourself stay on your profile.
      </p>
    </div>
  );
}
