import { useState, useEffect } from 'react';
import { fetchJobTemplates, deleteJobTemplate } from '../../../../services/engagementService';
import { showConfirm } from '../../../../utils/dialog';

// Start a new job from a saved template. Shown only when the recruiter has one.
export default function JobTemplatePicker({ onUse }) {
  const [templates, setTemplates] = useState([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchJobTemplates().then((res) => {
      if (!active) return;
      if (res.success) setTemplates(res.data.templates);
      else setError(res.message);
    });
    return () => { active = false; };
  }, []);

  const template = templates.find((t) => String(t.id) === selected);

  const remove = async () => {
    if (!await showConfirm(`Delete the template "${template.name}"?`, { title: 'Delete template?', confirmLabel: 'Delete', danger: true })) return;
    const res = await deleteJobTemplate(template.id);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setTemplates((prev) => prev.filter((t) => t.id !== template.id));
    setSelected('');
  };

  if (error) return <p className="text-xs font-bold text-rose-700">{error}</p>;
  if (!templates.length) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center gap-3">
      <span className="text-xs font-black text-slate-700 shrink-0">Start from a template</span>
      <select
        aria-label="Job template"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#3B00FF]"
      >
        <option value="">Choose a template...</option>
        {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <button type="button" disabled={!template} onClick={() => onUse(template.form)} className="px-4 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer disabled:opacity-50">
        Use Template
      </button>
      <button type="button" disabled={!template} onClick={remove} className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-40">
        Delete
      </button>
    </div>
  );
}
