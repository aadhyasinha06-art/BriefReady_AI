/**
 * Pure client-side fallback mapper mirroring `backend/app/services/studio_brief_mapper.py`.
 * Used ONLY if the backend omits `generated_studio_brief` (e.g., older server response
 * or freshly regenerated artifacts inside AIArtifactsPanel before a reload).
 * ZERO fabricated requirements, ZERO assumptions presented as confirmed facts.
 */

const NOT_SPECIFIED =
  'Not specified in the original project request — requires client confirmation.';

const clean = (v) => (v === null || v === undefined ? '' : String(v).trim());

const dedupe = (items) => {
  const seen = new Set();
  const out = [];
  for (const raw of items) {
    const val = clean(raw);
    if (!val) continue;
    const key = val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(val);
    }
  }
  return out;
};

function deriveAcceptanceCriterion(requirement, evidence = '') {
  const req = clean(requirement).replace(/\.$/, '');
  const low = req.toLowerCase();
  let criterion;

  if (low.includes('regist') && (low.includes('log in') || low.includes('login'))) {
    criterion =
      'Customers must be able to register a new account and log in with valid credentials, while invalid credentials are rejected.';
  } else if (low.includes('brows') && low.includes('cart')) {
    criterion =
      'Customers must be able to browse available products and add selected items to a shopping cart.';
  } else if (low.includes('brows')) {
    criterion = 'Customers must be able to browse available products.';
  } else if (low.includes('cart')) {
    criterion = 'Customers must be able to add items to and use a shopping cart.';
  } else if (low.includes('online payment') || (low.includes('payment') && low.includes('online'))) {
    criterion =
      'Customers must be able to complete online payments through the client-approved payment gateway (gateway selection pending confirmation).';
  } else if (
    low.includes('admin') &&
    (low.includes('product') || low.includes('order') || low.includes('management'))
  ) {
    criterion =
      'Administrators must be able to access the admin dashboard to manage products and orders.';
  } else {
    criterion = `The delivered system must satisfy '${req}' and allow stakeholder verification against the agreed behavior.`;
  }

  const ev = clean(evidence);
  const trace = ev ? ` [Source: ${req} — "${ev}"]` : ` [Source: ${req}]`;
  return `• ${criterion}${trace}`;
}

export const BRIEF_SECTION_KEYS = [
  'overview',
  'problemStatement',
  'objectives',
  'functionalRequirements',
  'nonFunctionalRequirements',
  'techStack',
  'scope',
  'outOfScope',
  'deliverables',
  'assumptions',
  'constraints',
  'dependencies',
  'acceptanceCriteria',
];

export function emptyStudioBrief() {
  return Object.fromEntries(BRIEF_SECTION_KEYS.map((k) => [k, '']));
}

export function normalizeStudioBrief(obj) {
  const out = emptyStudioBrief();
  if (!obj || typeof obj !== 'object') return out;
  for (const key of BRIEF_SECTION_KEYS) {
    out[key] = typeof obj[key] === 'string' ? obj[key] : '';
  }
  return out;
}

export function hasPopulatedSection(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return BRIEF_SECTION_KEYS.some((key) => typeof obj[key] === 'string' && obj[key].trim().length > 0);
}

/**
 * Single deterministic resolver for the 13-section Brief Studio editor.
 * Priority:
 *   1. Saved user-edited `studio_brief` (only if at least one section is non-empty)
 *   2. Backend-mapped `generated_studio_brief` (only if at least one section is non-empty)
 *   3. Client-side fallback mapped from `project_brief` / `deliverables` / `clarifications` / analysis
 *   4. Existing `project.brief` from AppContext (session/hydration)
 *   5. Empty 13-key object
 */
export function resolveBriefFromArtifacts(artifacts, project) {
  if (hasPopulatedSection(artifacts?.studio_brief)) {
    return {
      brief: normalizeStudioBrief(artifacts.studio_brief),
      source: 'user_edited',
    };
  }

  if (hasPopulatedSection(artifacts?.generated_studio_brief)) {
    return {
      brief: normalizeStudioBrief(artifacts.generated_studio_brief),
      source: 'ai_mapped',
    };
  }

  const clientMapped = mapArtifactsToStudioBriefClient(artifacts, project);
  if (hasPopulatedSection(clientMapped)) {
    return {
      brief: normalizeStudioBrief(clientMapped),
      source: 'ai_mapped',
    };
  }

  if (hasPopulatedSection(project?.brief)) {
    return {
      brief: normalizeStudioBrief(project.brief),
      source: project?.remoteProjectId ? 'ai_mapped' : 'session',
    };
  }

  return {
    brief: emptyStudioBrief(),
    source: project?.remoteProjectId ? 'none' : 'session',
  };
}

export function mapArtifactsToStudioBriefClient(artifacts, project) {
  const brief = artifacts?.project_brief || null;
  const deliv = artifacts?.deliverables || null;
  const clar = artifacts?.clarifications || null;
  const analysis = project?.aadhyaAnalysis || project?.geminiAnalysis || {};

  if (!brief && !deliv && !clar && !analysis.project_overview && !analysis.requirement_classification) {
    return null;
  }

  const overviewObj = analysis.project_overview || {};
  const details = analysis.extracted_details || {};
  const reqCls = analysis.requirement_classification || {};
  const missingDecisionsObj = analysis.missing_decisions || {};
  const scopeRisksObj = analysis.scope_risks || {};
  const contraDepsObj = analysis.contradictions_dependencies || {};
  const scopeBoundsObj = analysis.scope_boundaries || {};

  // 01 Overview
  const overview =
    clean(brief?.project_overview) ||
    clean(overviewObj.project_description) ||
    clean(project?.description) ||
    NOT_SPECIFIED;

  // 02 Problem Statement
  const rawRequest = clean(project?.rawClientMessage);
  const problemStatement = rawRequest
    ? `Client request context: "${rawRequest}"\n\nNote: No explicit business problem statement, current pain point, or measurable baseline was provided — requires client confirmation.`
    : overview !== NOT_SPECIFIED
    ? `Supported scope context: ${overview}\n\nNote: No explicit business problem statement was provided — requires client confirmation.`
    : NOT_SPECIFIED;

  // 03 Objectives
  const objectives =
    clean(brief?.main_objective) ||
    clean(overviewObj.main_objective) ||
    clean(project?.objectives) ||
    NOT_SPECIFIED;

  // 04 Functional Requirements
  const confirmedSource = brief?.confirmed_requirements || reqCls.confirmed || [];
  const confirmedItems = [];
  for (const item of confirmedSource) {
    if (typeof item === 'string' && item.trim()) {
      confirmedItems.push({ requirement: item.trim(), evidence: '' });
    } else if (item && clean(item.requirement)) {
      confirmedItems.push({ requirement: clean(item.requirement), evidence: clean(item.evidence) });
    }
  }
  if (!confirmedItems.length && Array.isArray(details.features)) {
    for (const feat of details.features) {
      if (clean(feat)) confirmedItems.push({ requirement: clean(feat), evidence: clean(feat) });
    }
  }
  const funcLines = [];
  if (confirmedItems.length) {
    funcLines.push('Confirmed Requirements:');
    for (const item of confirmedItems) {
      funcLines.push(
        `• ${item.requirement}${item.evidence ? ` (Evidence: "${item.evidence}")` : ''}`
      );
    }
  }
  const unclearItems = (reqCls.unclear || []).filter((u) => u && clean(u.requirement));
  if (unclearItems.length) {
    if (funcLines.length) funcLines.push('');
    funcLines.push('Unclear Requirements (Require Clarification):');
    for (const u of unclearItems) {
      funcLines.push(`• ${clean(u.requirement)}${clean(u.reason) ? ` — ${clean(u.reason)}` : ''}`);
    }
  }
  const functionalRequirements = funcLines.length ? funcLines.join('\n') : NOT_SPECIFIED;

  // 05 Non-Functional Requirements
  const nfrLines = [
    'No explicit non-functional requirements (performance, security, availability, compliance, or accessibility targets) were specified in the client request — requires client confirmation.',
  ];
  const riskPrompts = (scopeRisksObj.risks || [])
    .filter((r) => r && clean(r.risk))
    .map(
      (r) =>
        `• [${clean(r.severity) || 'Medium'}] ${clean(r.risk)}${clean(r.recommended_action) ? ` — ${clean(r.recommended_action)}` : ''}`
    );
  if (riskPrompts.length) {
    nfrLines.push('');
    nfrLines.push(
      'Flagged quality/security items requiring client confirmation (NOT confirmed requirements):'
    );
    nfrLines.push(...riskPrompts);
  }
  const nonFunctionalRequirements = nfrLines.join('\n');

  // 06 Proposed Technology Stack
  const techs = dedupe([...(brief?.technologies || []), ...(details.technologies || [])]);
  const techLines = techs.length
    ? techs.map((t) => `• ${t}`)
    : ['Not specified — requires client confirmation. No technologies or frameworks have been selected yet.'];
  const techDecisions = dedupe(
    (brief?.open_decisions || []).filter((d) =>
      ['tech', 'stack', 'host', 'infra', 'cloud', 'payment'].some((kw) =>
        clean(d).toLowerCase().includes(kw)
      )
    )
  );
  if (techDecisions.length) {
    techLines.push('');
    techLines.push('Open Technical Decisions:');
    techLines.push(...techDecisions.map((d) => `• ${d} — requires client confirmation`));
  }
  const techStack = techLines.join('\n');

  // 07 Project Scope
  const inScopeRaw = brief?.in_scope || scopeBoundsObj.in_scope || [];
  const inScopeEntries = dedupe(
    inScopeRaw
      .map((item) => (typeof item === 'string' ? item : item?.requirement || item?.item))
      .filter(Boolean)
      .map((txt) => `• ${clean(txt)}`)
  );
  const scopeLines = [];
  if (inScopeEntries.length) {
    scopeLines.push('In Scope:');
    scopeLines.push(...inScopeEntries);
  }
  const notDefined = (scopeBoundsObj.not_yet_defined || []).filter(
    (i) => i && clean(i.item || i.requirement)
  );
  if (notDefined.length) {
    if (scopeLines.length) scopeLines.push('');
    scopeLines.push('Not Yet Defined (Requires Clarification):');
    for (const i of notDefined) {
      const label = clean(i.item || i.requirement);
      scopeLines.push(`• ${label}${clean(i.reason) ? ` — ${clean(i.reason)}` : ''}`);
    }
  }
  const scope = scopeLines.length ? scopeLines.join('\n') : NOT_SPECIFIED;

  // 08 Out-of-Scope Items
  const outRaw = brief?.out_of_scope || scopeBoundsObj.out_of_scope || [];
  const outEntries = dedupe(
    outRaw
      .map((item) => (typeof item === 'string' ? item : item?.requirement || item?.item))
      .filter(Boolean)
      .map((txt) => `• ${clean(txt)}`)
  );
  const outOfScope = outEntries.length
    ? outEntries.join('\n')
    : 'Not specified — no explicit out-of-scope exclusions were stated in the client request. Requires client confirmation to prevent scope creep.';

  // 09 Deliverables
  const delivRaw = deliv?.deliverables || [];
  const delivBlocks = delivRaw
    .filter((d) => d && clean(d.title))
    .map((d, idx) => {
      let block = `${idx + 1}. ${clean(d.title)}`;
      if (clean(d.description)) block += `\n   ${clean(d.description)}`;
      if (clean(d.related_requirement)) block += `\n   Related requirement: ${clean(d.related_requirement)}`;
      return block;
    });
  const deliverables = delivBlocks.length
    ? delivBlocks.join('\n\n')
    : Array.isArray(details.pages) && details.pages.length
    ? details.pages.map((p) => `• ${clean(p)}`).join('\n')
    : 'Not specified — generate Deliverables or confirm deliverables with the client.';

  // 10 Assumptions
  const assumpLines = [
    'No explicit assumptions were provided in the original client request. Do NOT treat unconfirmed items below as agreed requirements.',
  ];
  const openDecisions = dedupe([
    ...(brief?.open_decisions || []),
    ...(missingDecisionsObj.missing_decisions || []).map((d) => d?.decision),
  ]);
  if (openDecisions.length) {
    assumpLines.push('');
    assumpLines.push('Open decisions requiring client confirmation:');
    assumpLines.push(...openDecisions.map((d) => `• ${d}`));
  } else if (Array.isArray(clar?.questions) && clar.questions.length) {
    assumpLines.push('');
    assumpLines.push('Pending clarification topics:');
    for (const q of clar.questions.slice(0, 6)) {
      if (clean(q?.related_issue)) assumpLines.push(`• ${clean(q.related_issue)}`);
    }
  }
  const assumptions = assumpLines.join('\n');

  // 11 Constraints
  const timeline = clean(brief?.timeline || details.timeline);
  const budget = clean(brief?.budget || details.budget);
  const constraintLines = [
    `Timeline: ${timeline || 'Not specified — requires client confirmation'}`,
    `Budget: ${budget || 'Not specified — requires client confirmation'}`,
  ];
  const resp = dedupe([...(brief?.responsibilities || []), ...(details.responsibilities || [])]);
  if (resp.length) {
    constraintLines.push('');
    constraintLines.push('Client / Team Responsibilities:');
    constraintLines.push(...resp.map((r) => `• ${r}`));
  }
  const missingConstraints = dedupe(
    (reqCls.missing || [])
      .map((m) => clean(m?.requirement))
      .filter((r) => r && !['project budget', 'project timeline'].includes(r.toLowerCase()))
  );
  if (missingConstraints.length) {
    constraintLines.push('');
    constraintLines.push('Additional Missing Information:');
    constraintLines.push(...missingConstraints.map((m) => `• ${m} — requires client confirmation`));
  }
  const constraints = constraintLines.join('\n');

  // 12 Dependencies
  const depLines = [];
  const seenDeps = new Set();
  for (const dep of contraDepsObj.dependencies || []) {
    const name = clean(dep?.dependency);
    if (!name) continue;
    seenDeps.add(name.toLowerCase());
    let entry = `• ${name}`;
    if (clean(dep.related_requirement)) entry += ` (Related: ${clean(dep.related_requirement)})`;
    if (clean(dep.impact)) entry += `\n  Impact: ${clean(dep.impact)}`;
    depLines.push(entry);
  }
  for (const rawDep of [...(brief?.dependencies || []), ...(details.dependencies || [])]) {
    const name = clean(rawDep);
    if (name && !seenDeps.has(name.toLowerCase())) {
      seenDeps.add(name.toLowerCase());
      depLines.push(`• ${name}`);
    }
  }
  const dependencies = depLines.length
    ? depLines.join('\n')
    : 'Not specified — no external dependencies were explicitly identified. Confirm third-party integrations with the client.';

  // 13 Acceptance Criteria
  const acceptanceCriteria = confirmedItems.length
    ? [
        'Proposed Acceptance Criteria (Derived from confirmed requirements — subject to stakeholder approval):',
        ...confirmedItems.map((item) => deriveAcceptanceCriterion(item.requirement, item.evidence)),
      ].join('\n')
    : 'Not specified — confirmed requirements are needed before testable acceptance criteria can be proposed.';

  return {
    overview,
    problemStatement,
    objectives,
    functionalRequirements,
    nonFunctionalRequirements,
    techStack,
    scope,
    outOfScope,
    deliverables,
    assumptions,
    constraints,
    dependencies,
    acceptanceCriteria,
  };
}
