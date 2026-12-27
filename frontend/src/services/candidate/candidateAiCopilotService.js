import { authenticatedFetch } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

/**
 * Sends a message or command action to the Candidate AI Career Copilot.
 * 
 * @param {string} message - Natural language user message (e.g., "Find jobs matching my skills")
 * @param {string|null} action - Optional direct action ('APPLY_JOB' | 'RECOMMEND_JOBS' | 'TRACK_APPLICATIONS')
 * @param {number|null} jobId - Target job id for direct apply actions
 * @param {object} memory - { history, context } so follow-up questions make sense
 */
export async function sendAICopilotMessage(message, action = null, jobId = null, memory = {}) {
  try {
    const payload = { message, ...memory };
    if (action) payload.action = action;
    if (jobId) payload.job_id = jobId;

    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/candidate/ai-copilot/chat/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.detail || errData.error || 'Failed to communicate with AI Copilot');
    }

    return await response.json();
  } catch (error) {
    console.error('AICopilotService error:', error);
    throw error;
  }
}

async function postJson(path, body) {
  const response = await authenticatedFetch(`${API_BASE_URL}/accounts/candidate/ai-copilot/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

/**
 * A draft for "Why are you a good fit for this role?". Nothing is saved or sent.
 * @returns {Promise<string>} the draft text
 */
export async function draftFitNote(jobId, resumeId = null) {
  const data = await postJson('fit-note/', { job_id: jobId, resume_id: resumeId || undefined });
  return data.note;
}

/** Practice interview: 'start' -> questions, 'feedback' -> review of one answer, 'summary' -> end report. */
export function startMockInterview(jobId) {
  return postJson('mock-interview/', { action: 'start', job_id: jobId });
}

export function reviewMockAnswer(jobId, question, answer) {
  return postJson('mock-interview/', { action: 'feedback', job_id: jobId, question, answer });
}

export function summariseMockInterview(jobId, rounds) {
  return postJson('mock-interview/', { action: 'summary', job_id: jobId, rounds });
}

/** Sends one application the candidate approved in a plan, with their own answers to the employer's questions. Called once per job so the window can Stop between jobs. */
export function applyPlannedJob(jobId, note, screeningAnswers) {
  return postJson('apply-plan/run/', { job_id: jobId, note, screening_answers: screeningAnswers });
}
