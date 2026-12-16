import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

const shortDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

// Declared outside the component so it is not re-created on every render.
const TrendTooltip = ({ active, payload, label, weekly }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-xl">
      <p className="text-xs font-bold text-slate-700 mb-2">{weekly ? `Week of ${shortDate(label)}` : shortDate(label)}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-xs">
          <span className="flex items-center gap-1.5 font-semibold" style={{ color: entry.color }}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <span className="font-extrabold text-slate-800">{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

export default function AnalyticsTrendChart({ trend, granularity }) {
  const weekly = granularity === 'week';
  const hasData = trend.some((point) => point.views > 0 || point.applications > 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-150 p-5 sm:p-6 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-black text-slate-900">Views &amp; Applications</h3>
          <p className="text-xs font-semibold text-slate-500 mt-0.5">{weekly ? 'Per week' : 'Per day'}</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-bold text-slate-700">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-indigo-300" />Views</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#3B00FF]" />Applications</span>
        </div>
      </div>

      {!hasData ? (
        <p className="text-xs font-bold text-slate-400 text-center py-16">No views or applications in this period.</p>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="analyticsViews" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a5b4fc" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#a5b4fc" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="analyticsApps" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B00FF" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3B00FF" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tickFormatter={shortDate}
                minTickGap={28}
                tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
              />
              <Tooltip content={<TrendTooltip weekly={weekly} />} />
              <Area type="monotone" dataKey="views" name="Views" stroke="#818cf8" strokeWidth={2} fill="url(#analyticsViews)" />
              <Area type="monotone" dataKey="applications" name="Applications" stroke="#3B00FF" strokeWidth={2.5} fill="url(#analyticsApps)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
