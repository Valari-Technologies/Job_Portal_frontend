import { useState, useEffect } from 'react';
import { fetchAllSkills, mergeSkill } from '../../../services/superAdmin/categorySkillService';
import CustomDropdown from '../../shared/CustomDropdown';
import useEscapeKey from '../../../utils/useEscapeKey';

// Folds a duplicate or misspelt skill into the right one.
export default function SkillMergeModal({ skill, onClose, onDone, onToast }) {
  useEscapeKey(Boolean(skill), onClose);
  const [options, setOptions] = useState([]);
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!skill) return undefined;
    let active = true;
    fetchAllSkills({ sort: 'name' }).then((res) => {
      if (!active) return;
      if (!res.success) {
        setError(res.message || 'Could not load skills.');
        return;
      }
      setOptions(res.results.filter((s) => s.id !== skill.id).map((s) => ({ value: String(s.id), label: s.name })));
    });
    return () => { active = false; };
  }, [skill]);

  if (!skill) return null;
  const target = options.find((o) => o.value === targetId);

  const submit = async () => {
    if (!targetId) {
      setError('Choose the skill to merge into.');
      return;
    }
    setBusy(true);
    const res = await mergeSkill(skill.id, Number(targetId));
    setBusy(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    if (onToast) onToast(res.message || 'Skills merged.');
    onDone();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Merge skill" onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
        <h3 className="text-lg font-black text-slate-850">Merge "{skill.name}"</h3>
        <p className="text-sm font-medium text-slate-600 leading-relaxed">
          Every job and candidate profile using "{skill.name}" will use the skill you choose, and "{skill.name}" will be removed.
        </p>
        <CustomDropdown
          id="merge-target"
          value={targetId}
          searchable={true}
          placeholder="Merge into..."
          options={options}
          onChange={(e) => { setTargetId(e.target.value); setError(''); }}
        />
        {target && (
          <p className="text-xs font-bold text-slate-500">"{skill.name}" will become "{target.label}".</p>
        )}
        {error && <p role="alert" className="text-xs font-bold text-rose-600">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer">
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={busy} className="px-5 py-2 rounded-xl text-xs font-extrabold text-white bg-teal-600 hover:bg-teal-700 transition-colors cursor-pointer disabled:opacity-50">
            {busy ? 'Merging...' : 'Merge'}
          </button>
        </div>
      </div>
    </div>
  );
}
