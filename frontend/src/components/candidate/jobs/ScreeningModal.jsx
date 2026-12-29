import { useState } from 'react';
import { X } from 'lucide-react';
import useEscapeKey from '../../../utils/useEscapeKey';

const inputClass = 'w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-slate-800 focus:border-[#3B00FF] focus:outline-none';

export default function ScreeningModal({ questions, onSubmit, onCancel }) {
  useEscapeKey(true, onCancel);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  const setAnswer = (id, value) => setAnswers(prev => ({ ...prev, [id]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (questions.some(q => !String(answers[q.id] ?? '').trim())) {
      setError('Please answer all the questions.');
      return;
    }
    setError('');
    setIsSending(true);
    const problem = await onSubmit(answers);
    if (problem) {
      setError(problem);
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 font-sans">
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label="Screening questions"
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-200 p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900">A few questions from the employer</h2>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">Answer these to send your application.</p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close" className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {questions.map((q) => (
          <div key={q.id} className="space-y-1.5">
            <p className="text-xs font-black text-slate-700">{q.text}</p>
            {q.type === 'YES_NO' ? (
              <div className="flex gap-2">
                {[['YES', 'Yes'], ['NO', 'No']].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={answers[q.id] === value}
                    onClick={() => setAnswer(q.id, value)}
                    className={`flex-1 py-2.5 rounded-xl border text-xs font-black cursor-pointer transition-colors ${
                      answers[q.id] === value
                        ? 'border-[#3B00FF] bg-indigo-50 text-[#3B00FF]'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type={q.type === 'NUMBER' ? 'number' : 'text'}
                min={q.type === 'NUMBER' ? 0 : undefined}
                step="any"
                maxLength={500}
                value={answers[q.id] || ''}
                onChange={(e) => setAnswer(q.id, e.target.value)}
                aria-label={q.text}
                className={inputClass}
              />
            )}
          </div>
        ))}

        {error && <p role="alert" className="text-xs font-bold text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={isSending}
          className="w-full py-3 rounded-xl bg-[#3B00FF] hover:bg-[#3000E0] text-white text-xs font-black cursor-pointer disabled:opacity-50"
        >
          {isSending ? 'Submitting Application...' : 'Submit Application'}
        </button>
      </form>
    </div>
  );
}
