import RecruiterJobCard from './RecruiterJobCard';
import RecruiterJobsEmptyState from './RecruiterJobsEmptyState';
import RecruiterJobsPagination from './RecruiterJobsPagination';

export default function RecruiterJobsList({ jobs, pagination, onPageChange, onJobChanged, isFiltered }) {
  if (!jobs || jobs.length === 0) {
    return <RecruiterJobsEmptyState isFiltered={isFiltered} />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {jobs.map((job, idx) => (
          <RecruiterJobCard key={job.id || idx} job={job} onJobChanged={onJobChanged} />
        ))}
      </div>
      <RecruiterJobsPagination pagination={pagination} onPageChange={onPageChange} />
    </div>
  );
}
