import { Eye, FileText, TrendingUp, Bookmark, UserPlus, Clock } from 'lucide-react';
import RecruiterMetricCard from '../dashboard/RecruiterMetricCard';

const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`);

export default function AnalyticsSummary({ summary }) {
  const days = summary.average_days_to_hire;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
      <RecruiterMetricCard title="JOB VIEWS" value={summary.views} icon={Eye} iconBgClass="bg-indigo-50" colorClass="text-indigo-600" />
      <RecruiterMetricCard title="APPLICATIONS" value={summary.applications} icon={FileText} iconBgClass="bg-blue-50" colorClass="text-blue-600" />
      <RecruiterMetricCard
        title="APPLY RATE"
        value={percent(summary.view_to_apply_rate)}
        icon={TrendingUp}
        iconBgClass="bg-emerald-50"
        colorClass="text-emerald-600"
        valueColorClass="text-emerald-600"
      />
      <RecruiterMetricCard
        title="SHORTLISTED"
        value={summary.shortlisted}
        icon={Bookmark}
        iconBgClass="bg-amber-50"
        colorClass="text-amber-600"
        valueColorClass="text-indigo-600"
      />
      <RecruiterMetricCard
        title="HIRED"
        value={summary.hired}
        icon={UserPlus}
        iconBgClass="bg-teal-50"
        colorClass="text-teal-600"
        valueColorClass="text-emerald-600"
      />
      <RecruiterMetricCard
        title="TIME TO HIRE"
        value={days === null || days === undefined ? '—' : `${days}d`}
        icon={Clock}
        iconBgClass="bg-purple-50"
        colorClass="text-purple-600"
      />
    </div>
  );
}
