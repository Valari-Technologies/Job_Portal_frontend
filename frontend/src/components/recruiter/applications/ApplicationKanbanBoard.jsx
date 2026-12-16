import { useState } from 'react';
import ApplicationKanbanCard from './ApplicationKanbanCard';
import ApplicationsEmptyState from './ApplicationsEmptyState';
import { BOARD_COLUMNS, CONFIRM_MOVES, boardColumnOf, canMove, columnLabel } from './kanbanRules';

export default function ApplicationKanbanBoard({ applications, onViewDetails, onMove, onNotice }) {
  const [draggingApp, setDraggingApp] = useState(null);
  const [overKey, setOverKey] = useState(null);
  const [pending, setPending] = useState(null); // { app, target } waiting for confirmation

  const onBoard = applications.filter(app => boardColumnOf(app.status));
  const hiddenCount = applications.length - onBoard.length;

  if (applications.length === 0) {
    return <ApplicationsEmptyState />;
  }

  const requestMove = (app, target) => {
    if (boardColumnOf(app.status) === target) return;
    if (!canMove(app.status, target)) {
      onNotice({
        type: 'error',
        text: `${app.candidate?.full_name || 'This applicant'} cannot be moved from ${columnLabel(boardColumnOf(app.status))} to ${columnLabel(target)}.`,
      });
      return;
    }
    if (CONFIRM_MOVES.includes(target)) {
      setPending({ app, target });
      return;
    }
    onMove(app, target);
  };

  const handleDragStart = (e, app) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(app.id));
    setDraggingApp(app);
  };

  const endDrag = () => {
    setDraggingApp(null);
    setOverKey(null);
  };

  const handleDrop = (e, key) => {
    e.preventDefault();
    const app = draggingApp;
    endDrag();
    if (app) requestMove(app, key);
  };

  const confirmPending = () => {
    const { app, target } = pending;
    setPending(null);
    onMove(app, target);
  };

  const pendingName = pending?.app?.candidate?.full_name || 'this applicant';
  const pendingJob = pending?.app?.job?.title || 'the job';

  return (
    <div className="space-y-3">
      <div className="flex gap-4 overflow-x-auto pb-3">
        {BOARD_COLUMNS.map(col => {
          const cards = onBoard.filter(app => boardColumnOf(app.status) === col.key);
          const accepts = draggingApp ? canMove(draggingApp.status, col.key) : false;
          const isOver = draggingApp && overKey === col.key && accepts;

          return (
            <div
              key={col.key}
              onDragOver={(e) => {
                if (!accepts) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (overKey !== col.key) setOverKey(col.key);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget) && overKey === col.key) setOverKey(null);
              }}
              onDrop={(e) => handleDrop(e, col.key)}
              className={`w-[270px] shrink-0 rounded-3xl border p-3 transition-all ${
                isOver
                  ? 'border-[#3B00FF] bg-indigo-50/60'
                  : draggingApp && !accepts && boardColumnOf(draggingApp.status) !== col.key
                    ? 'border-slate-200 bg-slate-50 opacity-50'
                    : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="flex items-center justify-between px-1 pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${col.dot}`} />
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 truncate">{col.label}</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-black text-slate-700">
                  {cards.length}
                </span>
              </div>

              <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-0.5">
                {cards.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 px-3 py-6 text-center text-[11px] font-bold text-slate-400">
                    {accepts ? 'Drop here' : 'No applicants'}
                  </div>
                ) : (
                  cards.map(app => (
                    <ApplicationKanbanCard
                      key={app.id}
                      application={app}
                      onViewDetails={onViewDetails}
                      onMove={requestMove}
                      isDragging={draggingApp?.id === app.id}
                      onDragStart={handleDragStart}
                      onDragEnd={endDrag}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {hiddenCount > 0 && (
        <p className="text-[11px] font-bold text-slate-400">
          {hiddenCount} withdrawn application{hiddenCount === 1 ? '' : 's'} not shown on the board.
        </p>
      )}

      {pending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fadeIn">
          <div role="alertdialog" aria-modal="true" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4 font-sans">
            <h3 className="text-lg font-black text-slate-900">
              {pending.target === 'REJECTED' ? 'Reject applicant?' : 'Mark as selected?'}
            </h3>
            <p className="text-sm font-semibold text-slate-600">
              {pending.target === 'REJECTED'
                ? `${pendingName} will be rejected for ${pendingJob} and will be informed.`
                : `${pendingName} will be marked as selected for ${pendingJob} and will be informed.`}
            </p>
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPending(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPending}
                className={`px-5 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer ${
                  pending.target === 'REJECTED' ? 'bg-red-600 hover:bg-red-700' : 'bg-[#3B00FF] hover:bg-[#3000E0]'
                }`}
              >
                {pending.target === 'REJECTED' ? 'Yes, Reject' : 'Yes, Select'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
