const BAR_COLORS = ['bg-blue-500', 'bg-amber-500', 'bg-indigo-500', 'bg-emerald-500', 'bg-emerald-700'];

export default function AnalyticsFunnel({ funnel, rejected, withdrawn }) {
  const hasApplications = funnel[0]?.count > 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-150 p-5 sm:p-6 space-y-5 shadow-xs">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="text-base font-black text-slate-900">Hiring Funnel</h3>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">
          How far applicants got. Each step counts everyone who reached it or went further.
        </p>
      </div>

      {!hasApplications ? (
        <p className="text-xs font-bold text-slate-400 text-center py-8">No applications in this period.</p>
      ) : (
        <div className="space-y-4">
          {funnel.map((stage, index) => (
            <div key={stage.key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-black text-slate-800">{stage.label}</span>
                <span className="flex items-center gap-2 font-bold text-slate-500">
                  {stage.dropped_from_previous > 0 && (
                    <span className="text-[11px] text-slate-400">−{stage.dropped_from_previous} from previous</span>
                  )}
                  <span className="text-sm font-black text-slate-900">{stage.count}</span>
                  <span className="w-12 text-right text-[11px]">{stage.percent_of_applied}%</span>
                </span>
              </div>
              <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${BAR_COLORS[index]} transition-all`}
                  style={{ width: `${stage.percent_of_applied || 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
        <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-100 text-[11px] font-black">
          {rejected} rejected
        </span>
        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-black">
          {withdrawn} withdrawn
        </span>
      </div>
    </div>
  );
}
