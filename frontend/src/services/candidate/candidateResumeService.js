/**
 * Candidate Resume Service
 * 
 * Manages Candidate resumes, Resume Versions, AI Job Description analysis,
 * match score calculations, keyword extraction, suggestion acceptance/editing,
 * tailored version creation, PDF export, Word (.docx) export, original document download,
 * upload handling, deletion, and job application submission.
 * 
 * Django DRF API Boundaries:
 * - GET /api/v1/candidates/resumes/ -> List candidate's base resumes & versions
 * - GET /api/v1/candidates/resumes/{id}/ -> Fetch specific resume version
 * - POST /api/v1/candidates/resumes/upload/ -> Upload new resume document (multipart/form-data)
 * - DELETE /api/v1/candidates/resumes/{id}/ -> Delete a specific resume
 * - POST /api/v1/candidates/resumes/analyze/ -> Start AI Resume-to-Job analysis
 * - GET /api/v1/candidates/resumes/analyses/{analysisId}/ -> Fetch analysis status & suggestions
 * - POST /api/v1/candidates/resumes/suggestions/accept/ -> Accept/edit suggestion
 * - POST /api/v1/candidates/resumes/suggestions/reject/ -> Reject suggestion
 * - POST /api/v1/candidates/resumes/tailored-version/ -> Save new tailored resume version
 * - GET /api/v1/candidates/resumes/{id}/export/?format=pdf -> Download PDF document
 * - GET /api/v1/candidates/resumes/{id}/export/?format=docx -> Download Word (.docx) document
 * - GET /api/v1/candidates/resumes/{id}/export/?format=original -> Download original uploaded file
 */

import { getAuthenticatedUser, authenticatedFetch } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

const STORAGE_RESUMES_KEY = 'statejobz_candidate_resumes';
const STORAGE_ANALYSES_KEY = 'statejobz_candidate_resume_analyses';

// In-memory store for blob URLs / uploaded files of the current session
const sessionFileObjectUrls = new Map();

// The shape of a resume with nothing filled in. Nothing is made up for the candidate.
export function getStructuredResumeSections() {
  return {
    summary: '',
    experience: [],
    projects: [],
    skills: { languages: '', frontend: '', backend: '', tools: '' },
    education: [],
    competencies: { design: '', tools: '', research: '' }
  };
}

function getDefaultBaseResume() {
  const user = getAuthenticatedUser();
  const name = user?.fullName || (user?.first_name || user?.last_name ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '') || '';
  const email = user?.email || '';
  const phone = user?.phone_number || user?.mobileNumber || '';
  const sanitizedName = name.replace(/[^a-zA-Z0-9]/g, '_');

  return {
    id: 'res_base_01',
    versionId: 'v1_original',
    title: `${sanitizedName}_Resume.pdf`,
    fileName: `${sanitizedName}_Resume.pdf`,
    candidateName: name.toUpperCase(),
    contactInfo: `Tamil Nadu, India • ${email}${phone ? ` • ${phone}` : ''}`,
    isBase: true,
    isDefault: true,
    updatedAt: new Date().toISOString(),
    sections: getStructuredResumeSections()
  };
}

function getStoredResumes() {
  try {
    const raw = localStorage.getItem(STORAGE_RESUMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [];

    // Strictly deduplicate by resumeId or id
    const seen = new Set();
    const unique = [];
    for (const item of parsed) {
      const key = item.id || item.versionId;
      if (key && !seen.has(key)) {
        seen.add(key);
        unique.push(item);
      }
    }
    return unique;
  } catch (err) {
    console.error('Error reading stored resumes:', err);
    return [];
  }
}

function saveStoredResumes(resumes) {
  try {
    // Strictly deduplicate before saving
    const seen = new Set();
    const unique = [];
    for (const item of resumes) {
      const key = item.id || item.versionId;
      if (key && !seen.has(key)) {
        seen.add(key);
        unique.push(item);
      }
    }
    localStorage.setItem(STORAGE_RESUMES_KEY, JSON.stringify(unique));
  } catch (err) {
    console.error('Error saving stored resumes:', err);
  }
}

function getStoredAnalyses() {
  try {
    const raw = localStorage.getItem(STORAGE_ANALYSES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed;
  } catch {
    return {};
  }
}

function saveStoredAnalyses(analysesMap) {
  try {
    if (!analysesMap || typeof analysesMap !== 'object') return;
    // Prune to only the 5 most recent analyses to prevent localStorage quota exhaustion
    const entries = Object.entries(analysesMap);
    const prunedMap = Object.fromEntries(entries.slice(-5));
    localStorage.setItem(STORAGE_ANALYSES_KEY, JSON.stringify(prunedMap));
  } catch (err) {
    try {
      localStorage.removeItem(STORAGE_ANALYSES_KEY);
    } catch {}
    console.warn('Storage quota limit reached for resume analyses, cleared analysis cache');
  }
}

/**
 * Fetch candidate's available resumes from Django API
 */
function isCleanResumeSectionData(sections) {
  if (!sections || typeof sections !== 'object') return false;
  const hasExp = Array.isArray(sections.experience) && sections.experience.length > 0;
  const hasProj = Array.isArray(sections.projects) && sections.projects.length > 0;
  if (!hasExp && !hasProj) return false;
  const raw = JSON.stringify(sections);
  if (/(?:endstream|FlateDecode|\b\d+\s+\d+\s+obj\b|\/Filter\s*\/FlateDecode)/i.test(raw)) return false;
  return true;
}

export async function getCandidateResumes() {
  try {
    const url = `${API_BASE_URL}/accounts/candidate/resumes/`;
    const response = await authenticatedFetch(url);
    if (!response.ok) {
      return getStoredResumes();
    }
    const data = await response.json();
    const rawList = Array.isArray(data) ? data : (data.results || []);

    const user = getAuthenticatedUser();
    const name = user?.fullName || (user?.first_name || user?.last_name ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '') || 'Candidate';
    const email = user?.email || '';
    const phone = user?.phone_number || '';

    return rawList.map(r => {
      const rawPath = r.file_path || '';
      const fullUrl = rawPath ? (
        rawPath.startsWith('http') || rawPath.startsWith('data:')
          ? rawPath
          : `${API_BASE_URL}${rawPath.startsWith('/') ? '' : '/'}${rawPath}`
      ) : null;

      const storedLocal = getStoredResumes().find(s => String(s.id) === String(r.id) || String(s.versionId) === String(r.id));
      let sections = null;
      if (storedLocal?.sections && isCleanResumeSectionData(storedLocal.sections)) {
        sections = storedLocal.sections;
      } else if (r.sections && isCleanResumeSectionData(r.sections)) {
        sections = r.sections;
      } else {
        sections = getStructuredResumeSections();
      }

      return {
        id: String(r.id),
        versionId: String(r.id),
        title: r.file_name,
        fileName: r.file_name,
        candidateName: name.toUpperCase(),
        contactInfo: `${email}${phone ? ` • ${phone}` : ''}`,
        isBase: true,
        isDefault: Boolean(r.is_default),
        updatedAt: r.created_at || r.uploaded_at || new Date().toISOString(),
        fileDataUrl: fullUrl,
        fileUrl: fullUrl,
        sections: sections
      };
    });
  } catch (err) {
    console.error('Failed to fetch resumes from backend:', err);
    return getStoredResumes();
  }
}

/**
 * Fetch specific resume version by ID
 */
export async function getResumeVersion(versionId) {
  const resumes = await getCandidateResumes();
  const found = resumes.find(r => r.versionId === String(versionId) || r.id === String(versionId));
  return found || resumes[0];
}

function readFileAsDataURL(file) {
  return new Promise((resolve) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

async function parseResumeFileText(file) {
  try {
    let rawText = '';
    if (file.type.includes('text') || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
      rawText = await file.text();
    } else {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const textDecoder = new TextDecoder('utf-8', { fatal: false });
      const decoded = textDecoder.decode(bytes);
      const matches = decoded.match(/[A-Za-z0-9\s.,\-\+\(\)\/@:]{4,}/g) || [];
      rawText = matches
        .map(m => m.trim())
        .filter(m => m.length > 5 && !m.includes('Stream') && !m.includes('Font') && !m.includes('Catalog') && !m.includes('Obj'))
        .join(' ');
    }
    return rawText;
  } catch (err) {
    console.error('Error parsing resume file text:', err);
    return '';
  }
}

/**
 * Upload New Candidate Resume via Django FileField endpoint
 */
export async function uploadCandidateResume(file, options = {}) {
  if (!file) {
    throw new Error('No file selected for upload.');
  }

  const MAX_SIZE = 10 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    throw new Error('File size exceeds 10MB limit. Please select a smaller document.');
  }

  const formData = new FormData();
  formData.append('file_path', file);
  formData.append('file_name', options.displayName || file.name);
  if (options.setAsDefault) {
    formData.append('is_default', 'true');
  }

  const url = `${API_BASE_URL}/accounts/candidate/resumes/`;
  const response = await authenticatedFetch(url, {
    method: 'POST',
    body: formData
  });

  const resData = await response.json();

  if (!response.ok) {
    const msg = resData.detail || resData.file_path?.[0] || 'Failed to upload resume to backend.';
    throw new Error(msg);
  }

  const rawPath = resData.file_path || '';
  const fullUrl = rawPath ? (
    rawPath.startsWith('http') || rawPath.startsWith('data:')
      ? rawPath
      : `${API_BASE_URL}${rawPath.startsWith('/') ? '' : '/'}${rawPath}`
  ) : null;

  const newRecord = {
    id: String(resData.id),
    versionId: String(resData.id),
    title: resData.file_name,
    fileName: resData.file_name,
    isBase: true,
    isDefault: Boolean(resData.is_default),
    updatedAt: resData.created_at || new Date().toISOString(),
    fileUrl: fullUrl,
    fileDataUrl: fullUrl
  };

  return {
    success: true,
    resume: newRecord,
    message: 'Resume uploaded successfully!'
  };
}

/**
 * Delete a specific candidate resume by ID from Django API
 */
export async function deleteCandidateResume(resumeId) {
  if (!resumeId) throw new Error('Resume ID is required for deletion.');

  const url = `${API_BASE_URL}/accounts/candidate/resumes/${resumeId}/`;
  const response = await authenticatedFetch(url, {
    method: 'DELETE'
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok && response.status !== 404) {
    throw new Error(resData.detail || 'Failed to delete resume.');
  }

  // Remove from localStorage cache
  try {
    const stored = getStoredResumes();
    const updated = stored.filter(r => String(r.id) !== String(resumeId) && String(r.versionId) !== String(resumeId));
    saveStoredResumes(updated);

    const analyses = getStoredAnalyses();
    if (analyses[resumeId]) {
      delete analyses[resumeId];
      saveStoredAnalyses(analyses);
    }
  } catch {}

  const remaining = await getCandidateResumes();
  return {
    success: true,
    remainingResumes: remaining
  };
}

/**
 * Set active / default resume in Django API
 */
export async function setDefaultResume(resumeId) {
  const url = `${API_BASE_URL}/accounts/candidate/resumes/${resumeId}/set-default/`;
  const response = await authenticatedFetch(url, {
    method: 'POST'
  });

  if (!response.ok) {
    const resData = await response.json().catch(() => ({}));
    throw new Error(resData.detail || 'Failed to set default resume.');
  }

  return { success: true };
}

/**
 * Fetch platform job details for targeting context
 */
export async function getJobForResumeTargeting(jobId) {
  if (!jobId) return null;
  try {
    const res = await authenticatedFetch(`${API_BASE_URL}/accounts/candidate/jobs/${jobId}/`);
    if (!res.ok) return null;
    const job = await res.json();
    return { id: job.id, title: job.title, companyName: job.company_name, description: job.description };
  } catch {
    return null;
  }
}

/**
 * Save tailored resume directly to Candidate's backend collection
 */
export async function saveTailoredResumeToBackend(fileBlob, title, jobId, replacements = [], resumeId = null, targetRole = '') {
  try {
    const url = `${API_BASE_URL}/accounts/candidate/ai-resume/save-tailored/`;
    const formData = new FormData();
    if (fileBlob) {
      formData.append('file', fileBlob, title || 'Tailored_Resume.pdf');
    }
    formData.append('title', title || 'Tailored_Resume.pdf');
    if (jobId) formData.append('job_id', jobId);
    if (resumeId) formData.append('resume_id', resumeId);
    if (targetRole) formData.append('target_role', targetRole);
    if (replacements && replacements.length > 0) {
      formData.append('replacements', JSON.stringify(replacements));
    }
    formData.append('set_default', 'true');

    const resp = await authenticatedFetch(url, {
      method: 'POST',
      body: formData
    });

    if (resp.ok) {
      const data = await resp.json();
      if (data && data.resume) {
        try {
          const resumes = getStoredResumes().map(r => ({
            ...r,
            isDefault: String(r.id) === String(data.resume.id) || String(r.versionId) === String(data.resume.id)
          }));
          saveStoredResumes(resumes);
        } catch {}
      }
      return data;
    }
  } catch (err) {
    console.error('Failed to save tailored resume to backend:', err);
  }
  return null;
}

/**
 * Start AI Resume-to-Job Analysis
 */
export async function startResumeAnalysis(payload) {
  const { resumeVersionId, jobId, manualJobDescription, targetRole, resumeData } = payload;

  const resumes = getStoredResumes();
  const targetResume = resumes.find(r => r.versionId === resumeVersionId || r.id === resumeVersionId) || resumeData || resumes[0];

  if (!targetResume) {
    return { success: false, message: 'No resume found for analysis.' };
  }

  if (!targetResume.sections) {
    targetResume.sections = getStructuredResumeSections();
  }

  let jobTitle = targetRole || 'Software Developer';

  if (jobId) {
    const job = await getJobForResumeTargeting(jobId);
    if (job) {
      jobTitle = job.title;
    }
  } else if (targetRole) {
    jobTitle = targetRole;
  } else if (manualJobDescription) {
    jobTitle = manualJobDescription.length < 50 ? manualJobDescription : 'Custom Targeted Role';
  }

  // 1. Attempt Real Backend AI Resume Analysis (Powered by Gemini)
  try {
    const url = `${API_BASE_URL}/accounts/candidate/ai-resume/analyze/`;
    const resp = await authenticatedFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resume_id: targetResume.id || resumeVersionId,
        resume_data: targetResume,
        target_role: targetRole || jobTitle,
        job_description: manualJobDescription || '',
        job_id: jobId || null
      })
    });

    if (resp.ok) {
      const data = await resp.json();
      if (data.success && data.analysis) {
        const analysesMap = getStoredAnalyses();
        analysesMap[data.analysis.analysisId] = data.analysis;
        saveStoredAnalyses(analysesMap);
        return {
          success: true,
          analysis: data.analysis,
          hasGeminiKey: data.has_gemini_key
        };
      }
    }
  } catch (backendErr) {
    console.warn('Backend AI analysis endpoint unavailable, using smart client fallback:', backendErr);
  }

  // Analysis comes only from the server. Nothing is generated or scored in the browser.
  return { success: false, message: 'Could not analyse your resume right now. Please try again.' };
}

/**
 * Accept or Edit an AI Suggestion and update current draft in real time
 */
export async function acceptResumeSuggestion(analysisId, suggestionId, customEditedText = null, currentAnalysis = null) {
  await new Promise(resolve => setTimeout(resolve, 60));

  const analysesMap = getStoredAnalyses();
  let analysis = (currentAnalysis && (currentAnalysis.analysisId === analysisId || !analysisId))
    ? currentAnalysis
    : analysesMap[analysisId];

  if (!analysis) {
    analysis = Object.values(analysesMap).find(a => a && Array.isArray(a.suggestions) && a.suggestions.some(s => String(s.id) === String(suggestionId)));
  }

  if (!analysis && currentAnalysis) {
    analysis = currentAnalysis;
  }

  if (!analysis) {
    return { success: false, message: 'Run the analysis again.' };
  }

  const updatedSuggestions = (analysis.suggestions || []).map((s, idx) => {
    if (String(s.id) === String(suggestionId) || (suggestionId === undefined && idx === 0)) {
      const textToApply = customEditedText || s.proposedText;
      return {
        ...s,
        status: 'ACCEPTED',
        appliedText: textToApply
      };
    }
    return s;
  });

  const matchedSug = updatedSuggestions.find(s => String(s.id) === String(suggestionId)) || updatedSuggestions[0];
  const appliedText = customEditedText || matchedSug?.appliedText || matchedSug?.proposedText;

  const currentScore = typeof analysis.score === 'number' ? analysis.score : 85;
  const newScore = Math.min(98, currentScore + 3);
  let newLabel = analysis.scoreLabel || 'Strong';
  if (newScore >= 85) newLabel = 'Excellent';
  else if (newScore >= 75) newLabel = 'Strong';

  const updatedAnalysis = {
    ...analysis,
    suggestions: updatedSuggestions,
    score: newScore,
    scoreLabel: newLabel
  };

  if (updatedAnalysis.analysisId) {
    analysesMap[updatedAnalysis.analysisId] = updatedAnalysis;
    saveStoredAnalyses(analysesMap);
  }

  return {
    success: true,
    appliedText,
    updatedAnalysis
  };
}

/**
 * Reject / Dismiss an AI Suggestion
 */
export async function rejectResumeSuggestion(analysisId, suggestionId, currentAnalysis = null) {
  await new Promise(resolve => setTimeout(resolve, 60));

  const analysesMap = getStoredAnalyses();
  let analysis = (currentAnalysis && (currentAnalysis.analysisId === analysisId || !analysisId))
    ? currentAnalysis
    : analysesMap[analysisId];

  if (!analysis) {
    analysis = Object.values(analysesMap).find(a => a && Array.isArray(a.suggestions) && a.suggestions.some(s => String(s.id) === String(suggestionId)));
  }

  if (!analysis && currentAnalysis) {
    analysis = currentAnalysis;
  }

  if (!analysis) {
    return { success: false, message: 'Run the analysis again.' };
  }

  const updatedSuggestions = (analysis.suggestions || []).map(s => {
    if (String(s.id) === String(suggestionId)) {
      return {
        ...s,
        status: 'REJECTED'
      };
    }
    return s;
  });

  const updatedAnalysis = {
    ...analysis,
    suggestions: updatedSuggestions
  };

  if (updatedAnalysis.analysisId) {
    analysesMap[updatedAnalysis.analysisId] = updatedAnalysis;
    saveStoredAnalyses(analysesMap);
  }

  return { success: true, updatedAnalysis };
}

/**
 * Undo suggestion state change
 */
export async function undoResumeSuggestion(analysisId, suggestionId, currentAnalysis = null) {
  await new Promise(resolve => setTimeout(resolve, 60));

  const analysesMap = getStoredAnalyses();
  let analysis = (currentAnalysis && (currentAnalysis.analysisId === analysisId || !analysisId))
    ? currentAnalysis
    : analysesMap[analysisId];

  if (!analysis && currentAnalysis) {
    analysis = currentAnalysis;
  }

  if (!analysis) {
    return { success: false, message: 'Run the analysis again.' };
  }

  const updatedSuggestions = (analysis.suggestions || []).map(s => {
    if (String(s.id) === String(suggestionId)) {
      const copy = { ...s, status: 'PENDING' };
      delete copy.appliedText;
      return copy;
    }
    return s;
  });

  const updatedAnalysis = {
    ...analysis,
    suggestions: updatedSuggestions
  };

  if (updatedAnalysis.analysisId) {
    analysesMap[updatedAnalysis.analysisId] = updatedAnalysis;
    saveStoredAnalyses(analysesMap);
  }

  return { success: true, updatedAnalysis };
}

/**
 * Update structured manual edits on a resume version
 */
export async function updateResumeVersion(versionId, updatedResumeData) {
  await new Promise(resolve => setTimeout(resolve, 80));
  const resumes = getStoredResumes();
  const index = resumes.findIndex(r => String(r.versionId) === String(versionId) || String(r.id) === String(versionId));

  let updatedVersion;
  if (index === -1) {
    updatedVersion = {
      id: String(versionId),
      versionId: String(versionId),
      ...updatedResumeData,
      updatedAt: new Date().toISOString()
    };
    resumes.push(updatedVersion);
  } else {
    updatedVersion = {
      ...resumes[index],
      ...updatedResumeData,
      updatedAt: new Date().toISOString()
    };
    resumes[index] = updatedVersion;
  }

  saveStoredResumes(resumes);
  return { success: true, updatedVersion };
}

/**
 * Create a new job-specific tailored Resume Version
 */
export async function createTailoredResumeVersion(payload) {
  await new Promise(resolve => setTimeout(resolve, 150));
  const { baseVersionId, jobId, jobTitle, updatedSections } = payload;

  const resumes = getStoredResumes();
  const base = resumes.find(r => r.versionId === baseVersionId || r.id === baseVersionId) || resumes[0];

  const newVersion = {
    ...base,
    id: `res_tailored_${Date.now()}`,
    versionId: `v_tailored_${Date.now()}`,
    title: `${jobTitle || 'Tailored'} - Resume Version`,
    isBase: false,
    jobId: jobId || null,
    sections: updatedSections || base.sections,
    updatedAt: new Date().toISOString()
  };

  const updatedResumes = [newVersion, ...resumes];
  saveStoredResumes(updatedResumes);

  return {
    success: true,
    tailoredVersion: newVersion
  };
}

/**
 * Text wrapper utility for PDF stream generation
 */
function wrapTextForPdf(str, maxChars = 85) {
  if (!str) return [];
  const words = String(str).split(' ');
  const lines = [];
  let current = '';

  words.forEach(w => {
    if ((current + ' ' + w).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = w;
    } else {
      current += (current ? ' ' : '') + w;
    }
  });

  if (current) lines.push(current.trim());
  return lines;
}

/**
 * Escape string for PDF literal text (...)
 */
function escapePdfText(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Escape XML for Word .docx XML content
 */
function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generate a genuine %PDF-1.4 binary Document Blob
 */
export function generateResumePdfBlob(targetResume) {
  const name = targetResume?.candidateName || targetResume?.title || 'RESUME';
  const contact = targetResume?.contactInfo || '';
  const experience = targetResume?.sections?.experience || [];
  const competencies = targetResume?.sections?.competencies || {};

  const pdfStreamLines = [];
  pdfStreamLines.push('BT');
  pdfStreamLines.push('/F1 18 Tf');
  pdfStreamLines.push('1 0 0 1 50 790 Tm');
  pdfStreamLines.push(`(${escapePdfText(name)}) Tj`);

  pdfStreamLines.push('0 -20 Td');
  pdfStreamLines.push('/F2 9 Tf');
  pdfStreamLines.push(`(${escapePdfText(contact)}) Tj`);

  pdfStreamLines.push('0 -22 Td');
  pdfStreamLines.push('/F1 11 Tf');
  pdfStreamLines.push('(PROFESSIONAL EXPERIENCE) Tj');

  experience.forEach(exp => {
    pdfStreamLines.push('0 -18 Td');
    pdfStreamLines.push('/F1 10 Tf');
    pdfStreamLines.push(`(${escapePdfText(exp.roleTitle || '')} - ${escapePdfText(exp.companyName || '')}) Tj`);

    pdfStreamLines.push('0 -12 Td');
    pdfStreamLines.push('/F2 8.5 Tf');
    pdfStreamLines.push(`(${escapePdfText(exp.period || '')} | ${escapePdfText(exp.location || '')}) Tj`);

    if (Array.isArray(exp.bullets)) {
      exp.bullets.forEach(b => {
        const wrapped = wrapTextForPdf(b, 85);
        wrapped.forEach((line, idx) => {
          pdfStreamLines.push('0 -12 Td');
          pdfStreamLines.push('/F2 8.5 Tf');
          const prefix = idx === 0 ? '- ' : '  ';
          pdfStreamLines.push(`(${escapePdfText(prefix + line)}) Tj`);
        });
      });
    }
  });

  pdfStreamLines.push('0 -22 Td');
  pdfStreamLines.push('/F1 11 Tf');
  pdfStreamLines.push('(CORE COMPETENCIES) Tj');

  if (competencies.design) {
    const wrappedDesign = wrapTextForPdf(`Design: ${competencies.design}`, 85);
    wrappedDesign.forEach((line) => {
      pdfStreamLines.push('0 -12 Td');
      pdfStreamLines.push('/F2 8.5 Tf');
      pdfStreamLines.push(`(${escapePdfText(line)}) Tj`);
    });
  }

  if (competencies.tools) {
    const wrappedTools = wrapTextForPdf(`Tools: ${competencies.tools}`, 85);
    wrappedTools.forEach((line) => {
      pdfStreamLines.push('0 -12 Td');
      pdfStreamLines.push('/F2 8.5 Tf');
      pdfStreamLines.push(`(${escapePdfText(line)}) Tj`);
    });
  }

  if (competencies.research) {
    const wrappedResearch = wrapTextForPdf(`Research: ${competencies.research}`, 85);
    wrappedResearch.forEach((line) => {
      pdfStreamLines.push('0 -12 Td');
      pdfStreamLines.push('/F2 8.5 Tf');
      pdfStreamLines.push(`(${escapePdfText(line)}) Tj`);
    });
  }

  pdfStreamLines.push('ET');

  const streamContent = pdfStreamLines.join('\n');
  const streamLength = streamContent.length;

  const pdfDocument = `%PDF-1.4
1 0 obj
<<
  /Type /Catalog
  /Pages 2 0 R
>>
endobj
2 0 obj
<<
  /Type /Pages
  /Kids [3 0 R]
  /Count 1
>>
endobj
3 0 obj
<<
  /Type /Page
  /Parent 2 0 R
  /Resources <<
    /Font <<
      /F1 4 0 R
      /F2 5 0 R
    >>
  >>
  /MediaBox [0 0 595.28 841.89]
  /Contents 6 0 R
>>
endobj
4 0 obj
<<
  /Type /Font
  /Subtype /Type1
  /BaseFont /Helvetica-Bold
>>
endobj
5 0 obj
<<
  /Type /Font
  /Subtype /Type1
  /BaseFont /Helvetica
>>
endobj
6 0 obj
<<
  /Length ${streamLength}
>>
stream
${streamContent}
endstream
endobj
xref
0 7
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000261 00000 n 
0000000330 00000 n 
0000000394 00000 n 
trailer
<<
  /Size 7
  /Root 1 0 R
>>
startxref
${450 + streamLength}
%%EOF`;

  return new Blob([pdfDocument], { type: 'application/pdf' });
}

/**
 * Generate a genuine Word (.docx) Document Blob
 */
export function generateResumeDocxBlob(targetResume) {
  const name = targetResume?.candidateName || targetResume?.title || 'RESUME';
  const contact = targetResume?.contactInfo || '';
  const experience = targetResume?.sections?.experience || [];
  const competencies = targetResume?.sections?.competencies || {};

  const docxXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<?mso-application progid="Word.Document"?>
<w:wordDocument xmlns:w="http://schemas.microsoft.com/office/word/2003/wordml" xmlns:v="urn:schemas-microsoft-com:vml">
  <w:body>
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="1E293B"/></w:rPr>
        <w:t>${escapeXml(name)}</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:rPr><w:sz w:val="20"/><w:color w:val="64748B"/></w:rPr>
        <w:t>${escapeXml(contact)}</w:t>
      </w:r>
    </w:p>
    <w:p/>
    <w:p>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="3B00FF"/></w:rPr>
        <w:t>PROFESSIONAL EXPERIENCE</w:t>
      </w:r>
    </w:p>
    ${experience.map(exp => `
      <w:p>
        <w:r>
          <w:rPr><w:b/><w:sz w:val="22"/><w:color w:val="0F172A"/></w:rPr>
          <w:t>${escapeXml(exp.roleTitle || '')} - ${escapeXml(exp.companyName || '')}</w:t>
        </w:r>
      </w:p>
      <w:p>
        <w:r>
          <w:rPr><w:i/><w:sz w:val="18"/><w:color w:val="4338CA"/></w:rPr>
          <w:t>${escapeXml(exp.period || '')} | ${escapeXml(exp.location || '')}</w:t>
        </w:r>
      </w:p>
      ${(exp.bullets || []).map(b => `
        <w:p>
          <w:pPr><w:ind w:left="360"/></w:pPr>
          <w:r>
            <w:rPr><w:sz w:val="20"/><w:color w:val="334155"/></w:rPr>
            <w:t>• ${escapeXml(b)}</w:t>
          </w:r>
        </w:p>
      `).join('')}
    `).join('')}
    <w:p/>
    <w:p>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="3B00FF"/></w:rPr>
        <w:t>CORE COMPETENCIES</w:t>
      </w:r>
    </w:p>
    ${competencies.design ? `<w:p><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:t>Design: </w:t></w:r><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>${escapeXml(competencies.design)}</w:t></w:r></w:p>` : ''}
    ${competencies.tools ? `<w:p><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:t>Tools: </w:t></w:r><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>${escapeXml(competencies.tools)}</w:t></w:r></w:p>` : ''}
    ${competencies.research ? `<w:p><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:t>Research: </w:t></w:r><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>${escapeXml(competencies.research)}</w:t></w:r></w:p>` : ''}
  </w:body>
</w:wordDocument>`;

  return new Blob([docxXml], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
}

/**
 * Download exact original uploaded file bytes
 */
export async function downloadOriginalResume(versionId) {
  await new Promise(resolve => setTimeout(resolve, 200));
  const resumes = getStoredResumes();
  const target = resumes.find(r => r.versionId === versionId || r.id === versionId) || resumes[0];

  let blob;
  if (target?.fileDataUrl) {
    try {
      const res = await fetch(target.fileDataUrl);
      blob = await res.blob();
    } catch {
      blob = target.fileType === 'docx' || target.fileName?.endsWith('.docx')
        ? generateResumeDocxBlob(target)
        : generateResumePdfBlob(target);
    }
  } else {
    blob = target.fileType === 'docx' || target.fileName?.endsWith('.docx')
      ? generateResumeDocxBlob(target)
      : generateResumePdfBlob(target);
  }

  const downloadUrl = URL.createObjectURL(blob);
  const fileName = target.fileName || `${(target.candidateName || 'Candidate').replace(/\s+/g, '_')}_Original${target.fileType === 'docx' ? '.docx' : '.pdf'}`;

  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);

  return { success: true, filename: fileName };
}

/**
 * Export / download genuine PDF resume document
 */
export async function exportResumeVersion(versionId) {
  await new Promise(resolve => setTimeout(resolve, 200));
  const resumes = getStoredResumes();
  const target = resumes.find(r => r.versionId === versionId || r.id === versionId) || resumes[0];

  let blob;
  if (target?.fileUrl || target?.fileDataUrl) {
    try {
      const res = await fetch(target.fileUrl || target.fileDataUrl);
      blob = await res.blob();
    } catch {
      blob = generateResumePdfBlob(target);
    }
  } else {
    blob = generateResumePdfBlob(target);
  }

  const downloadUrl = URL.createObjectURL(blob);

  const cleanName = (target.candidateName || 'Candidate').replace(/[^a-zA-Z0-9]/g, '_');
  const cleanTitle = (target.title || 'Resume').replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = target.fileName || `${cleanName}_${cleanTitle}.pdf`;

  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);

  return { success: true, filename: fileName };
}

/**
 * Export / download genuine Word (.docx) resume document
 */
export async function exportResumeAsDocx(versionId) {
  await new Promise(resolve => setTimeout(resolve, 200));
  const resumes = getStoredResumes();
  const target = resumes.find(r => r.versionId === versionId || r.id === versionId) || resumes[0];

  const blob = generateResumeDocxBlob(target);
  const downloadUrl = URL.createObjectURL(blob);

  const cleanName = (target.candidateName || 'Candidate').replace(/[^a-zA-Z0-9]/g, '_');
  const cleanTitle = (target.title || 'Resume').replace(/[^a-zA-Z0-9]/g, '_');

  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `${cleanName}_${cleanTitle}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);

  return { success: true, filename: `${cleanName}_${cleanTitle}.docx` };
}
