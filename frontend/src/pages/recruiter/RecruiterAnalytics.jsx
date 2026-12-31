import { useState, useEffect } from 'react';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import CustomDropdown from '../../components/shared/CustomDropdown';
import AnalyticsSummary from '../../components/recruiter/analytics/AnalyticsSummary';
import AnalyticsFunnel from '../../components/recruiter/analytics/AnalyticsFunnel';
import AnalyticsTrendChart from '../../components/recruiter/analytics/AnalyticsTrendChart';
import AnalyticsJobsTable from '../../components/recruiter/analytics/AnalyticsJobsTable';
import { fetchRecruiterAnalytics } from '../../services/recruiter/recruiterAnalyticsService';

const RANGES = [
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: '90', label: '90 days' },
  { key: 'all', label: 'All time' },
];

const sinceLabel = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function RecruiterAnalytics() {
  const [range, setRange] = useState('30');
  const [jobId, setJobId] = useState('ALL');
  // The last answer, tagged with the filters it was asked for.
  const [result, setResult] = useState({ key: null });

  const [reloadKey, setReloadKey] = useState(0);

  const key = `${range}|${jobId}`;
  const isLoading = result.key !== key;

  useEffect(() => {
    let cancelled = false;
    fetchRecruiterAnalytics({ range, jobId }).then((res) => {
      if (!cancelled) setResult({ key: `${range}|${jobId}`, ...res });
    });
    return () => { cancelled = true; };
  }, [range, jobId, reloadKey]);

  const retry = () => {
    setResult({ key: null });
    setReloadKey((n) => n + 1);
  };

  const data = result.success ? result.data : null;
  const jobs = data?.jobs || [];
  const jobOptions = [
    { value: 'ALL', label: 'All Jobs' },
    ...jobs.map((job) => ({ value: String(job.id), label: job.title })),
  ];
  const selectedJob = jobs.find((job) => String(job.id) === jobId);

  return (
    <RecruiterLayout activeTab="analytics">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        <div className="border-b border-slate-150 pb-4">
          <h1 className="text-2xl md:text-3xl font-black text-indigo-950 tracking-tight">Hiring Analytics</h1>
          <p className="text-xs md:text-sm font-bold text-slate-450 mt-1">
            {selectedJob ? `${selectedJob.title} Role` : 'See how your jobs are performing, from views to hires.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <CustomDropdown
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            options={jobOptions}
            className="min-w-[200px]"
          />
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 self-start sm:self-auto" role="group" aria-label="Date range">
            {RANGES.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={range === item.key}
                onClick={() => setRange(item.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer min-h-[36px] ${
                  range === item.key ? 'bg-[#3B00FF] text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {result.key !== null && !result.success && (
          <PageError title="We couldn't load your analytics" message={result.message} onRetry={retry} />
        )}

        {result.key === null && <PageLoading label="Loading analytics..." />}

        {data && (
          <div className={`space-y-6 transition-opacity ${isLoading ? 'opacity-50' : ''}`}>
            <AnalyticsSummary summary={data.summary} />

            <p className="text-[11px] font-bold text-slate-400">
              {data.views_tracked_since
                ? `Job views are counted since ${sinceLabel(data.views_tracked_since)}. Each person counts once a day. Apply rate shows "—" until a job has more views than applications.`
                : 'No job views have been recorded yet. They appear as candidates open your job pages.'}
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <AnalyticsFunnel funnel={data.funnel} rejected={data.rejected} withdrawn={data.withdrawn} />
              <AnalyticsTrendChart trend={data.trend} granularity={data.trend_granularity} />
            </div>

            {data.summary.hires_measured > 0 && (
              <p className="text-[11px] font-bold text-slate-400">
                Time to hire is the average from applying to being selected, based on {data.summary.hires_measured} hire{data.summary.hires_measured === 1 ? '' : 's'}.
              </p>
            )}

            <AnalyticsJobsTable jobs={jobs} selectedJobId={jobId} onSelectJob={setJobId} />
          </div>
        )}
      </main>
    </RecruiterLayout>
  );
}
