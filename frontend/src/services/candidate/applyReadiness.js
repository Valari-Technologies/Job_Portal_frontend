import { fetchProfileTips } from '../engagementService';

const SEEN_KEY = 'tnjobz_apply_nudge_seen';
// Without these two the employer cannot score the application and the candidate gets no matches.
const BASICS = ['resume', 'skills'];

// What is still missing from the profile at the moment of applying. Empty once the
// candidate has chosen to apply anyway, so the question is asked once per visit, not per job.
export async function getApplyConcerns() {
  if (sessionStorage.getItem(SEEN_KEY)) return [];
  const res = await fetchProfileTips();
  if (!res.success) return [];
  return res.data.tips.filter((tip) => !tip.done && BASICS.includes(tip.id));
}

export function markApplyNudgeSeen() {
  sessionStorage.setItem(SEEN_KEY, '1');
}
