import { Plus, X } from 'lucide-react';
import CustomDropdown from '../../../shared/CustomDropdown';

const MAX_QUESTIONS = 5;
const TYPE_OPTIONS = [
  { value: 'YES_NO', label: 'Yes / No' },
  { value: 'NUMBER', label: 'Number' },
  { value: 'TEXT', label: 'Short answer' }
];
const WANTED_OPTIONS = [
  { value: '', label: 'Any answer' },
  { value: 'YES', label: 'Wanted: Yes' },
  { value: 'NO', label: 'Wanted: No' }
];

const inputClass = 'w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:border-indigo-500 min-h-[44px]';

export default function ScreeningQuestionsEditor({ questions, onChange, error }) {
  const update = (index, patch) => {
    onChange(questions.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  return (
    <div className="space-y-5" data-error={!!error}>
      <h2 className="text-xs font-black text-indigo-600 uppercase tracking-wider border-b border-slate-100 pb-2">
        SCREENING QUESTIONS
      </h2>
      <p className="text-xs font-semibold text-slate-500">
        Candidates answer these while applying (up to {MAX_QUESTIONS}). The wanted answer is hidden from them and nobody is rejected automatically.
      </p>

      {questions.map((q, index) => (
        <div key={index} className="p-3 rounded-xl border border-slate-200 space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={q.text}
              maxLength={200}
              onChange={(e) => update(index, { text: e.target.value })}
              placeholder="e.g. Do you have a two-wheeler?"
              aria-label={`Question ${index + 1}`}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => onChange(questions.filter((_, i) => i !== index))}
              aria-label="Remove question"
              className="p-2 text-slate-400 hover:text-red-500 rounded-xl hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CustomDropdown
              value={q.type}
              onChange={(e) => update(index, { type: e.target.value, expected: '' })}
              options={TYPE_OPTIONS}
            />
            {q.type === 'YES_NO' && (
              <CustomDropdown
                value={q.expected || ''}
                onChange={(e) => update(index, { expected: e.target.value })}
                options={WANTED_OPTIONS}
              />
            )}
            {q.type === 'NUMBER' && (
              <input
                type="number"
                value={q.expected || ''}
                onChange={(e) => update(index, { expected: e.target.value })}
                placeholder="Wanted minimum (optional)"
                aria-label="Wanted minimum"
                className={inputClass}
              />
            )}
          </div>
        </div>
      ))}

      {error && <p className="text-xs text-red-500 font-semibold">{error}</p>}

      {questions.length < MAX_QUESTIONS && (
        <button
          type="button"
          onClick={() => onChange([...questions, { text: '', type: 'YES_NO', expected: '' }])}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Question
        </button>
      )}
    </div>
  );
}
