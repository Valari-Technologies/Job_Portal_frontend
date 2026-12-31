// One rule for "what status is this job really in", used by the job card and the status filter
// so the badge and the filter can never disagree.

const normalise = (value) => String(value || '').trim().toUpperCase().replace(/\s+/g, '_');

export function isPastDeadline(deadline) {
  if (!deadline) return false;
  const today = new Date().toLocaleDateString('en-CA');
  return String(deadline).split('T')[0] < today;
}

/** PUBLISHED, EXPIRED, PENDING_REVIEW, REJECTED, CLOSED, DRAFT, or the job's own status if unknown. */
export function effectiveJobStatus(job) {
  let key = normalise(job?.status) || normalise(job?.status_label);
  if (key === 'ACTIVE') key = 'PUBLISHED';
  // A live job past its deadline is expired, even before the server has caught up.
  if (key === 'PUBLISHED' && isPastDeadline(job?.deadline || job?.application_deadline)) return 'EXPIRED';
  return key;
}

/** True when the job belongs under the chosen status filter ("Expired", "Pending Review", ...). */
export function jobMatchesStatusFilter(job, filterLabel) {
  const target = normalise(filterLabel);
  return Boolean(target) && effectiveJobStatus(job) === target;
}

export function statusText(value) {
  const words = String(value || '').replace(/_/g, ' ').trim().toLowerCase();
  return words ? words.replace(/\b\w/g, (c) => c.toUpperCase()) : 'Draft';
}
