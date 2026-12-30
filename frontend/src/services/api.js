/**
 * BRIEFREADY — Live FastAPI + Aadhya_AI_Files (7-Module Gemini Pipeline) API Service
 * Uses Vite env override (VITE_API_URL) or defaults to http://127.0.0.1:8000.
 * Never embeds or exposes any Gemini API keys in the frontend bundle.
 */

export const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
  'http://127.0.0.1:8000';

const AUTH_TOKEN_KEY = 'briefready_auth_token';

export function getAuthToken() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage.getItem(AUTH_TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

export function setAuthToken(token) {
  try {
    if (typeof window === 'undefined') return;
    if (token) window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    else window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Storage blocked — keep operating gracefully
  }
}

function authHeaders(extra = {}) {
  const token = getAuthToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}

function notifyUnauthorized(response) {
  if (response.status === 401 && typeof window !== 'undefined' && getAuthToken()) {
    window.dispatchEvent(new CustomEvent('briefready:unauthorized'));
  }
}

async function extractErrorDetail(response, fallback) {
  try {
    const body = await response.json();
    if (typeof body?.detail === 'string') return body.detail;
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) return body.detail[0].msg;
  } catch {
    // Non-JSON error body
  }
  return fallback;
}

export async function analyzeRequestRemote(message, options = {}) {
  const { projectName, saveProject = true, signal } = options;
  const response = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      message,
      project_name: projectName || null,
      save_project: saveProject,
    }),
    signal,
  });

  notifyUnauthorized(response);

  if (!response.ok) {
    const msg = await extractErrorDetail(
      response,
      `Analysis request failed (HTTP ${response.status})`
    );
    const err = new Error(msg);
    err.status = response.status;
    err.kind = response.headers.get('X-BriefReady-Error-Kind') || null;
    err.failedModule = response.headers.get('X-BriefReady-Failed-Module') || null;
    throw err;
  }

  return response.json();
}

export async function checkBackendHealthRemote(signal) {
  const response = await fetch(`${API_BASE_URL}/api/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Health check failed (HTTP ${response.status})`);
  }

  return response.json();
}

export async function listProjectsRemote(signal) {
  const response = await fetch(`${API_BASE_URL}/api/projects`, {
    method: 'GET',
    headers: authHeaders({ Accept: 'application/json' }),
    signal,
    cache: 'no-store',
  });

  notifyUnauthorized(response);

  if (!response.ok) {
    throw new Error(`Failed to load projects (HTTP ${response.status})`);
  }

  return response.json();
}

async function callFeatureEndpoint(path, { method = 'POST', body, signal } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: authHeaders(
      body !== undefined ? { 'Content-Type': 'application/json' } : { Accept: 'application/json' }
    ),
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
    cache: 'no-store',
  });

  notifyUnauthorized(response);

  if (!response.ok) {
    const msg = await extractErrorDetail(response, `Request failed (HTTP ${response.status})`);
    const err = new Error(msg);
    err.status = response.status;
    err.kind = response.headers.get('X-BriefReady-Error-Kind') || null;
    err.failedModule = response.headers.get('X-BriefReady-Failed-Module') || null;
    throw err;
  }

  if (response.status === 204) return null;
  return response.json();
}

/* ── Authentication Endpoints ──────────────────────────────── */
export function registerRemote({ fullName, email, password }, signal) {
  return callFeatureEndpoint('/api/auth/register', {
    method: 'POST',
    body: { full_name: fullName, email, password },
    signal,
  });
}

export function loginRemote({ email, password }, signal) {
  return callFeatureEndpoint('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    signal,
  });
}

export function logoutRemote(signal) {
  return callFeatureEndpoint('/api/auth/logout', { method: 'POST', signal });
}

export function getMeRemote(signal) {
  return callFeatureEndpoint('/api/auth/me', { method: 'GET', signal });
}

/* ── Dashboard, Projects, Safe Permanent Deletion ─────────── */
export function getDashboardStatsRemote(signal) {
  return callFeatureEndpoint('/api/dashboard/stats', { method: 'GET', signal });
}

export function updateProjectRemote(remoteProjectId, patch, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}`, {
    method: 'PATCH',
    body: patch,
    signal,
  });
}

export function deleteProjectRemote(remoteProjectId, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}`, {
    method: 'DELETE',
    signal,
  });
}

/* ── Persistent Roadmap CRUD Endpoints ────────────────────── */
export function listRoadmapTasksRemote(remoteProjectId, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/roadmap`, { method: 'GET', signal });
}

export function createRoadmapTaskRemote(remoteProjectId, payload, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/roadmap`, {
    method: 'POST',
    body: payload,
    signal,
  });
}

export function updateRoadmapTaskRemote(remoteProjectId, taskId, patch, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/roadmap/${taskId}`, {
    method: 'PATCH',
    body: patch,
    signal,
  });
}

export function deleteRoadmapTaskRemote(remoteProjectId, taskId, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/roadmap/${taskId}`, {
    method: 'DELETE',
    signal,
  });
}

export async function getProjectRemote(remoteProjectId, signal) {
  const response = await fetch(`${API_BASE_URL}/api/projects/${remoteProjectId}`, {
    method: 'GET',
    headers: authHeaders({ Accept: 'application/json' }),
    signal,
    cache: 'no-store',
  });

  notifyUnauthorized(response);

  if (!response.ok) {
    const msg = await extractErrorDetail(response, `Failed to load project (HTTP ${response.status})`);
    const err = new Error(msg);
    err.status = response.status;
    throw err;
  }

  return response.json();
}

export function getProjectArtifactsRemote(remoteProjectId, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/artifacts`, { method: 'GET', signal });
}

export function generateProjectBriefRemote(remoteProjectId, body = {}, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/brief/generate`, { body, signal });
}

export function saveProjectBriefRemote(remoteProjectId, projectBrief, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/artifacts/brief`, {
    method: 'PUT',
    body: { project_brief: projectBrief },
    signal,
  });
}

export function saveStudioBriefRemote(remoteProjectId, studioBrief, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/artifacts/brief`, {
    method: 'PUT',
    body: { studio_brief: studioBrief },
    signal,
  });
}

export function resetStudioBriefRemote(remoteProjectId, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/artifacts/brief`, {
    method: 'PUT',
    body: { clear_studio_brief: true },
    signal,
  });
}

export function generateDeliverablesRemote(remoteProjectId, body = {}, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/deliverables/generate`, { body, signal });
}

export function generateClarificationsRemote(remoteProjectId, body = {}, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/clarifications/generate`, { body, signal });
}

export function formatReportRemote(remoteProjectId, body = {}, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/report/format`, { body, signal });
}

export function runCompletePipelineRemote(remoteProjectId, signal) {
  return callFeatureEndpoint(`/api/projects/${remoteProjectId}/complete-pipeline`, { signal });
}

/**
 * Pure adapter that maps the exact 7-module `Aadhya_AI_Files` response
 * (plus backward-compatible legacy 2-field records) into the frontend project
 * model WITHOUT fabricating any requirements, evidence, or scores.
 */
export function mapGeminiAnalysisToProjectPatch(apiResponse, rawRequest = '') {
  const overview = apiResponse.project_overview || apiResponse.classification?.project_overview || {};
  const details = apiResponse.extracted_details || apiResponse.classification?.extracted_details || {};
  const reqCls =
    apiResponse.requirement_classification ||
    apiResponse.classification?.requirement_classification ||
    null;

  const vagueDetection = apiResponse.vague_detection || null;
  const missingDecisions = apiResponse.missing_decisions || null;
  const clarityScoreObj = apiResponse.clarity_score || null;
  const scopeRisksObj = apiResponse.scope_risks || null;
  const contraDepsObj = apiResponse.contradictions_dependencies || null;
  const scopeBoundsObj = apiResponse.scope_boundaries || null;

  const features = Array.isArray(details.features) ? details.features : [];
  const pages = Array.isArray(details.pages) ? details.pages : [];
  const technologies = Array.isArray(details.technologies) ? details.technologies : [];
  const responsibilities = Array.isArray(details.responsibilities) ? details.responsibilities : [];
  const dependenciesList = Array.isArray(details.dependencies) ? details.dependencies : [];

  const requirements = [];

  if (reqCls) {
    (reqCls.confirmed || []).forEach((item, idx) => {
      requirements.push({
        id: `aadhya-c-${idx + 1}`,
        classification: 'confirmed',
        priority: idx < 3 ? 'high' : 'medium',
        confidence: 0,
        title: item.requirement,
        interpretation: item.reason || 'Explicitly stated by the client.',
        evidence: item.evidence || '',
        explanation: item.reason || 'Classified as confirmed by Module 1.',
        relatedQuestionId: null,
      });
    });
    (reqCls.unclear || []).forEach((item, idx) => {
      requirements.push({
        id: `aadhya-u-${idx + 1}`,
        classification: 'unclear',
        priority: 'high',
        confidence: 0,
        title: item.requirement,
        interpretation: item.reason || 'Requires clarification from client.',
        evidence: item.evidence || '',
        explanation: item.reason || 'Classified as unclear by Module 1.',
        relatedQuestionId: null,
      });
    });
    (reqCls.missing || []).forEach((item, idx) => {
      requirements.push({
        id: `aadhya-m-${idx + 1}`,
        classification: 'missing',
        priority: 'high',
        confidence: 0,
        title: item.requirement,
        interpretation: item.reason || 'Missing from original request.',
        evidence: item.evidence || null,
        explanation: item.reason || 'Classified as missing by Module 1.',
        relatedQuestionId: null,
      });
    });
  } else {
    features.forEach((feat, idx) => {
      requirements.push({
        id: `gem-feat-${idx + 1}`,
        classification: 'confirmed',
        priority: idx < 3 ? 'high' : 'medium',
        confidence: 0,
        title: feat,
        interpretation: `Explicitly extracted by Gemini (${apiResponse.model || 'gemini'}).`,
        evidence: feat,
        explanation: 'Extracted from original client request.',
        relatedQuestionId: null,
      });
    });
  }

  // Real Module 4 Clarity Score if available; otherwise simple ratio
  const confirmedCount = requirements.filter((r) => r.classification === 'confirmed').length;
  const totalCount = Math.max(1, requirements.length);
  const clarityScore =
    clarityScoreObj && typeof clarityScoreObj.overall_score === 'number'
      ? clarityScoreObj.overall_score
      : Math.round((confirmedCount / totalCount) * 100);

  const highRisks = (scopeRisksObj?.risks || []).filter(
    (r) => String(r.severity || '').toLowerCase() === 'high'
  ).length;
  const riskLevel =
    highRisks > 0 || clarityScore < 45 ? 'high' : clarityScore < 75 ? 'medium' : 'low';

  // Aggregate real clarification questions from Modules 2, 3, and 6
  const clarifications = [];
  (vagueDetection?.vague_phrases || []).forEach((vp, i) => {
    if (vp.clarification_question) {
      clarifications.push({
        id: `vp-q-${i + 1}`,
        category: 'Vague Phrase',
        priority: 'medium',
        status: 'unresolved',
        question: vp.clarification_question,
        reason: vp.reason || '',
        relatedRequirementId: null,
        suggestedFormat: vp.phrase ? `Clarify "${vp.phrase}"` : 'Specific measurable definition',
      });
    }
  });
  (missingDecisions?.missing_decisions || []).forEach((md, i) => {
    if (md.clarification_question) {
      clarifications.push({
        id: `md-q-${i + 1}`,
        category: 'Missing Decision',
        priority: 'high',
        status: 'unresolved',
        question: md.clarification_question,
        reason: md.reason || md.impact || '',
        relatedRequirementId: null,
        suggestedFormat: md.decision || 'Explicit client confirmation',
      });
    }
  });
  (contraDepsObj?.contradictions || []).forEach((ct, i) => {
    if (ct.clarification_question) {
      clarifications.push({
        id: `ct-q-${i + 1}`,
        category: 'Contradiction',
        priority: 'high',
        status: 'unresolved',
        question: ct.clarification_question,
        reason: ct.explanation || '',
        relatedRequirementId: null,
        suggestedFormat: 'Resolve conflicting statements',
      });
    }
  });

  const hasFullSevenModules = Boolean(
    vagueDetection || missingDecisions || clarityScoreObj || scopeRisksObj || contraDepsObj || scopeBoundsObj
  );

  return {
    status: 'analyzed',
    category: overview.project_type || 'Web Application',
    description: overview.project_description || '',
    objectives: overview.main_objective || '',
    clarityScore,
    completeness: clarityScore,
    riskLevel,
    aiSource: 'gemini',
    aiModel: apiResponse.model,
    engine: apiResponse.engine || (hasFullSevenModules ? 'Aadhya_AI_Files (7-module pipeline)' : 'Gemini'),
    remoteProjectId: apiResponse.project_id ?? null,
    remoteAnalysisId: apiResponse.analysis_id ?? null,
    geminiAnalysis: {
      project_overview: overview,
      extracted_details: details,
      requirement_classification: reqCls,
    },
    aadhyaAnalysis: {
      hasFullSevenModules,
      project_overview: overview,
      extracted_details: details,
      requirement_classification: reqCls,
      vague_detection: vagueDetection,
      missing_decisions: missingDecisions,
      clarity_score: clarityScoreObj,
      scope_risks: scopeRisksObj,
      contradictions_dependencies: contraDepsObj,
      scope_boundaries: scopeBoundsObj,
    },
    requirements,
    signals: {
      vaguePhrases: (vagueDetection?.vague_phrases || []).map((v) => ({
        phrase: v.phrase,
        note: v.reason,
      })),
      contradictions: (contraDepsObj?.contradictions || []).map((c) => ({
        summary: c.issue,
        impact: c.explanation,
      })),
      scopeRisks: (scopeRisksObj?.risks || []).map((r) => `[${r.severity}] ${r.risk}`),
      dependencies:
        (contraDepsObj?.dependencies || []).length > 0
          ? contraDepsObj.dependencies.map((d) => d.dependency)
          : dependenciesList,
      technicalUncertainties: technologies.length === 0 ? ['No technology stack explicitly mentioned.'] : [],
      assumptions: [],
      constraints: [
        details.timeline && `Timeline: ${details.timeline}`,
        details.budget && `Budget: ${details.budget}`,
      ].filter(Boolean),
    },
    brief: {
      overview:
        overview.project_description ||
        'Not specified in the original project request — requires client confirmation.',
      problemStatement: rawRequest
        ? `Client request context: "${rawRequest}"\n\nNote: No explicit business problem statement, current pain point, or measurable baseline was provided — requires client confirmation.`
        : 'Not specified in the original project request — requires client confirmation.',
      objectives:
        overview.main_objective ||
        'Not specified in the original project request — requires client confirmation.',
      functionalRequirements:
        (reqCls?.confirmed || []).length > 0
          ? reqCls.confirmed
              .map((c) => `• ${c.requirement}${c.evidence ? ` (Evidence: "${c.evidence}")` : ''}`)
              .join('\n')
          : features.length > 0
          ? features.map((f) => `• ${f}`).join('\n')
          : 'Not specified in the original project request — requires client confirmation.',
      nonFunctionalRequirements:
        'No explicit non-functional requirements were specified in the client request — requires client confirmation.',
      techStack:
        technologies.length > 0
          ? technologies.map((t) => `• ${t}`).join('\n')
          : 'Not specified — requires client confirmation. No technologies or frameworks have been selected yet.',
      scope:
        (scopeBoundsObj?.in_scope || []).length > 0
          ? scopeBoundsObj.in_scope.map((s) => `• ${s.item}`).join('\n')
          : features.length > 0
          ? features.map((f) => `• ${f}`).join('\n')
          : 'Not specified in the original project request — requires client confirmation.',
      outOfScope:
        (scopeBoundsObj?.out_of_scope || []).length > 0
          ? scopeBoundsObj.out_of_scope.map((s) => `• ${s.item}`).join('\n')
          : 'Not specified — no explicit out-of-scope exclusions were stated in the client request. Requires client confirmation to prevent scope creep.',
      deliverables:
        pages.length > 0
          ? pages.map((p) => `• ${p}`).join('\n')
          : 'Not specified — generate Deliverables or confirm deliverables with the client.',
      assumptions:
        'No explicit assumptions were provided in the original client request. Do NOT treat open decisions as confirmed requirements.',
      constraints: [
        `Timeline: ${details.timeline || 'Not specified — requires client confirmation'}`,
        `Budget: ${details.budget || 'Not specified — requires client confirmation'}`,
      ].join('\n'),
      dependencies:
        (contraDepsObj?.dependencies || []).length > 0
          ? contraDepsObj.dependencies.map((d) => `• ${d.dependency}`).join('\n')
          : dependenciesList.length > 0
          ? dependenciesList.map((d) => `• ${d}`).join('\n')
          : 'Not specified — no external dependencies were explicitly identified.',
      acceptanceCriteria:
        responsibilities.length > 0
          ? responsibilities.map((r) => `• ${r}`).join('\n')
          : (reqCls?.confirmed || []).length > 0
          ? [
              'Proposed Acceptance Criteria (Derived from confirmed requirements — subject to stakeholder approval):',
              ...reqCls.confirmed.map((c) => `• The system must satisfy "${c.requirement}" and allow stakeholder verification.`),
            ].join('\n')
          : 'Not specified — confirmed requirements are needed before testable acceptance criteria can be proposed.',
    },
    clarifications,
    roadmap: features.slice(0, 6).map((feat, idx) => ({
      id: `aadhya-tsk-${idx + 1}`,
      title: feat,
      description: 'Extracted from client request by Module 1 — confirm estimates during sprint planning.',
      milestone: idx < 2 ? 'M1 · Foundation' : 'M2 · Core Features',
      priority: idx < 2 ? 'high' : 'medium',
      status: 'pending',
      dependencies: dependenciesList[0] || 'None',
      relatedRequirementId: null,
    })),
    updatedAt: new Date().toISOString(),
  };
}
