import { useEffect, useState } from 'react';
import { fetchResumeScore } from '../../../services/engagementService';

// The server's ATS score for a resume, read from the file. Pass no id for the default resume.
export default function useResumeScore(resumeId, target = {}) {
  const [result, setResult] = useState(null);
  const jobId = target.jobId || '';
  const role = target.jobId ? '' : (target.role || '').trim();
  const key = `${resumeId || ''}|${jobId}|${role}`;

  useEffect(() => {
    let active = true;
    fetchResumeScore(resumeId, { jobId, role }).then((res) => {
      if (active) setResult({ key, report: res.success ? res.data : null, error: res.success ? '' : res.message });
    });
    return () => { active = false; };
  }, [resumeId, jobId, role, key]);

  // A result for another resume or target is not shown while the new one loads.
  const isCurrent = result && result.key === key;
  return { report: isCurrent ? result.report : null, error: isCurrent ? result.error : '', isLoading: !isCurrent };
}

export function describeScore({ report, error, isLoading }) {
  if (isLoading) return { score: null, label: 'Reading', feedback: 'Reading your resume...' };
  if (error) return { score: null, label: 'Unavailable', feedback: error };
  if (!report?.readable) {
    return { score: null, label: 'Not readable', feedback: 'No text could be read from this file. Upload a text-based PDF or Word resume, not a scanned picture.' };
  }
  const { score } = report;
  const tips = report.checks.filter((check) => check.tip).sort((a, b) => (b.max - b.points) - (a.max - a.points));
  return {
    score,
    label: score >= 80 ? 'Strong' : score >= 60 ? 'Fair' : 'Needs Work',
    feedback: tips.length ? tips.slice(0, 2).map((check) => check.tip).join(' ') : 'Your resume has every part we check for.',
  };
}
