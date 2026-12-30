/**
 * BRIEFREADY — Frontend Demo Fixtures Layer
 *
 * Strictly separated temporary frontend data for independent UI demonstration.
 * Nothing in this file pretends to be live server-generated AI output.
 * When the FastAPI backend is connected later, replace calls through
 * `src/services/api.js` while keeping the same data shapes.
 */

export const REQUIREMENT_TEMPLATES = [
  {
    id: 'tpl-saas',
    name: 'B2B Marketplace Request',
    category: 'Web Application',
    clientText:
      'We need a modern B2B marketplace where verified suppliers can list bulk hardware, receive RFQ quotes from buyers, and negotiate pricing inside a fast dashboard. Needs role-based access, Stripe payouts sometime after launch, mobile-friendly views, and maybe some AI matching later. Timeline is ASAP because we have a trade show coming up.',
  },
  {
    id: 'tpl-health',
    name: 'Telehealth Booking App',
    category: 'Mobile & Web',
    clientText:
      'Looking to build a patient portal and mobile app for our dental clinics. Patients should book/reschedule appointments, upload insurance cards, and get SMS reminders. Doctors need a daily schedule view and quick notes. Should be super secure and compliant, integrate with our current calendar tool (we will confirm which one next week), and feel calm and trustworthy.',
  },
  {
    id: 'tpl-ai',
    name: 'Internal Support Copilot',
    category: 'AI Platform',
    clientText:
      'Our support team answers 800 tickets a week across Zendesk and Slack. Build an internal copilot that pulls answers from our Notion wiki and drafts replies with citations. Managers want analytics on deflection rate and response times. Must NOT send anything automatically without human review. Budget is flexible if ROI is clear.',
  },
];

export const INITIAL_PROJECTS = [
  {
    id: 'prj-vanguard',
    name: 'Vanguard B2B Marketplace',
    category: 'Web Application',
    status: 'analyzed',
    clarityScore: 76,
    riskLevel: 'medium',
    completeness: 72,
    updatedAt: '2026-12-27T16:40:00Z',
    description:
      'Supplier procurement marketplace with RFQ negotiations, role-based access control, and staged Stripe Connect payout support.',
    objectives:
      'Launch a demo-ready marketplace before the Q2 trade show with clean supplier onboarding, searchable catalog, and buyer RFQ workflow.',
    techPreferences: 'React, TypeScript, FastAPI, PostgreSQL, Redis',
    additionalContext: 'Trade show deadline is hard; international tax logic can follow in Phase 2.',
    rawClientMessage:
      'We need a modern B2B marketplace where verified suppliers can list bulk hardware, receive RFQ quotes from buyers, and negotiate pricing inside a fast dashboard. Needs role-based access, Stripe payouts sometime after launch, mobile-friendly views, and maybe some AI matching later. Timeline is ASAP because we have a trade show coming up.',
    requirements: [
      {
        id: 'req-101',
        classification: 'confirmed',
        priority: 'high',
        confidence: 96,
        title: 'Verified supplier hardware catalog',
        interpretation: 'Suppliers must be able to create, edit, and publish bulk hardware listings after verification.',
        evidence: 'verified suppliers can list bulk hardware',
        explanation: 'Explicitly requested core marketplace capability with clear actor and object.',
        relatedQuestionId: null,
      },
      {
        id: 'req-102',
        classification: 'confirmed',
        priority: 'high',
        confidence: 94,
        title: 'RFQ quote & negotiation workflow',
        interpretation: 'Buyers submit Requests for Quote and exchange counter-offers with suppliers inside a dashboard.',
        evidence: 'receive RFQ quotes from buyers, and negotiate pricing inside a fast dashboard',
        explanation: 'Directly defines the primary transaction loop prior to checkout.',
        relatedQuestionId: 'q-102',
      },
      {
        id: 'req-103',
        classification: 'confirmed',
        priority: 'high',
        confidence: 92,
        title: 'Role-based access control (RBAC)',
        interpretation: 'Separate permission boundaries for buyers, suppliers, and platform administrators.',
        evidence: 'Needs role-based access',
        explanation: 'Required security primitive, though exact role matrix still needs confirmation.',
        relatedQuestionId: null,
      },
      {
        id: 'req-104',
        classification: 'unclear',
        priority: 'high',
        confidence: 62,
        title: 'Stripe payout timing & release scope',
        interpretation: 'Payments and payouts via Stripe are desired, but launch inclusion is ambiguous.',
        evidence: 'Stripe payouts sometime after launch',
        explanation: 'Phrase "sometime after launch" leaves MVP billing vs. offline invoicing undefined.',
        relatedQuestionId: 'q-101',
      },
      {
        id: 'req-105',
        classification: 'unclear',
        priority: 'medium',
        confidence: 58,
        title: 'AI matching recommendation scope',
        interpretation: 'Client hints at automated buyer-supplier matching without success criteria or training data.',
        evidence: 'maybe some AI matching later',
        explanation: 'Speculative phrase "maybe" should be moved to out-of-scope or Phase 2.',
        relatedQuestionId: 'q-103',
      },
      {
        id: 'req-106',
        classification: 'unclear',
        priority: 'high',
        confidence: 54,
        title: 'Exact delivery deadline',
        interpretation: 'Trade show date is referenced as the deadline driver but no calendar date is specified.',
        evidence: 'Timeline is ASAP because we have a trade show coming up',
        explanation: 'Cannot estimate sprint scope without a concrete target date.',
        relatedQuestionId: 'q-104',
      },
      {
        id: 'req-107',
        classification: 'missing',
        priority: 'high',
        confidence: 0,
        title: 'Supplier verification criteria & KYC',
        interpretation: 'No definition of documents, review workflow, or third-party checks needed to verify a supplier.',
        evidence: null,
        explanation: 'Marketplace explicitly mentions "verified suppliers" without specifying how verification works.',
        relatedQuestionId: 'q-102',
      },
      {
        id: 'req-108',
        classification: 'missing',
        priority: 'medium',
        confidence: 0,
        title: 'Multi-currency, tax, and shipping rules',
        interpretation: 'No mention of supported currencies, VAT/sales tax compliance, or freight quoting.',
        evidence: null,
        explanation: 'Bulk hardware RFQs routinely require regional currency and incoterm clarity.',
        relatedQuestionId: 'q-105',
      },
    ],
    signals: {
      vaguePhrases: [
        { phrase: 'modern B2B marketplace', note: 'No visual benchmark or competitor reference provided.' },
        { phrase: 'sometime after launch', note: 'Creates ambiguity around Phase 1 payment architecture.' },
        { phrase: 'maybe some AI matching later', note: 'Uncommitted feature risking quiet scope creep.' },
        { phrase: 'Timeline is ASAP', note: 'Must convert into a hard calendar milestone.' },
      ],
      contradictions: [
        {
          summary: 'Hard trade-show timeline vs. open-ended marketplace + payouts + AI hints',
          impact: 'Attempting full KYC, live payouts, and matching before the trade show risks delivery failure.',
        },
      ],
      scopeRisks: [
        'Payment compliance (Stripe Connect onboarding) can add 2–3 weeks unexpectedly.',
        'Undefined supplier verification workflow blocks launch readiness.',
      ],
      dependencies: [
        'Client confirmation of trade show date and booth demo scenarios.',
        'Selection of transactional email provider for RFQ alerts.',
      ],
      technicalUncertainties: [
        'Expected peak concurrent users and SKU catalog volume.',
        'Whether file attachments (CAD sheets, spec PDFs) are required in RFQs.',
      ],
      assumptions: [
        'MVP ships with English UI and USD pricing only.',
        'Manual admin approval handles initial supplier verification.',
      ],
      constraints: [
        'Must be responsive across desktop, tablet, and mobile viewports.',
        'Authentication must enforce separate buyer, supplier, and admin permissions.',
      ],
    },
    brief: {
      overview:
        'Vanguard is a responsive B2B hardware marketplace designed to connect verified suppliers with procurement teams through structured RFQ quotes and in-app price negotiation.',
      problemStatement:
        'Industrial hardware buyers rely on fragmented email threads and spreadsheets to request bulk quotes, slowing procurement and obscuring negotiation history.',
      objectives:
        'Deliver a trade-show-ready MVP featuring verified supplier catalogs, searchable SKUs, buyer RFQ creation, and auditable counter-offer threads.',
      functionalRequirements:
        '• Role-based authentication for Buyer, Supplier, and Admin.\n• Supplier product listing management with bulk MOQ tiers.\n• Buyer RFQ submission, message thread, and quote comparison.\n• Admin supplier approval queue and audit overview.',
      nonFunctionalRequirements:
        '• Sub-250ms API response target for catalog filtering.\n• Responsive layouts for tablet and mobile floor demos.\n• Full audit logging on quote price revisions.',
      techStack:
        'Frontend: React 18, Vite, CSS Design Tokens.\nBackend (planned): FastAPI, PostgreSQL, Redis.\nPayments (Phase 2): Stripe Connect.',
      scope:
        'Supplier onboarding, admin manual verification, hardware catalog, RFQ creation, negotiation thread, responsive dashboard.',
      outOfScope:
        'Live automated Stripe payouts (Phase 2), AI supplier matching engine (Phase 2), freight carrier API booking.',
      deliverables:
        '• Interactive web MVP with seeded trade-show catalog.\n• Role-based admin approval panel.\n• Deployment runbook and QA checklist.',
      assumptions:
        'English-only interface and USD pricing for MVP; manual admin review suffices for first 50 suppliers.',
      constraints:
        'Hard external milestone driven by upcoming trade show date (exact date pending client confirmation).',
      dependencies:
        'Brand assets, sample hardware SKUs, and finalized verification checklist from client stakeholder.',
      acceptanceCriteria:
        '• Admin can approve a supplier within 3 clicks.\n• Buyer can submit an RFQ and receive a supplier counter-offer in real time.\n• Zero unauthorized cross-tenant data access between competing suppliers.',
    },
    clarifications: [
      {
        id: 'q-101',
        category: 'Scope & Billing',
        priority: 'high',
        status: 'unresolved',
        question: 'For the trade show launch, should transactions settle via offline invoices with Stripe Connect deferred to Phase 2?',
        reason: 'Prevents payment compliance delays from jeopardizing the hard demo deadline.',
        relatedRequirementId: 'req-104',
        suggestedFormat: 'Yes/No + target go-live month for online payouts',
      },
      {
        id: 'q-102',
        category: 'Onboarding & Trust',
        priority: 'high',
        status: 'unresolved',
        question: 'Which exact documents or checks are required before a supplier receives "Verified" status?',
        reason: 'Determines whether simple admin approval suffices or a KYC vendor is needed.',
        relatedRequirementId: 'req-107',
        suggestedFormat: 'Bullet list of required fields/documents',
      },
      {
        id: 'q-103',
        category: 'Future Roadmap',
        priority: 'medium',
        status: 'resolved',
        question: 'Can AI supplier matching be formally placed in Phase 2 after baseline RFQ data is collected?',
        reason: 'Protects MVP schedule and avoids speculative ML engineering.',
        relatedRequirementId: 'req-105',
        suggestedFormat: 'Confirmed Phase 2 deferral',
      },
      {
        id: 'q-104',
        category: 'Timeline',
        priority: 'high',
        status: 'unresolved',
        question: 'What is the exact calendar date of the trade show and the code-freeze date for demos?',
        reason: 'Required to finalize sprint sequencing and feature cutline.',
        relatedRequirementId: 'req-106',
        suggestedFormat: 'YYYY-MM-DD (event date + rehearsal date)',
      },
      {
        id: 'q-105',
        category: 'Commerce Rules',
        priority: 'medium',
        status: 'unresolved',
        question: 'Will MVP quotes require multi-currency conversion, VAT/tax calculation, or shipping incoterms?',
        reason: 'Impacts data schema for RFQ line items and totals.',
        relatedRequirementId: 'req-108',
        suggestedFormat: 'List of supported regions/currencies',
      },
    ],
    roadmap: [
      {
        id: 'tsk-101',
        title: 'Lock MVP cutline & trade show milestone',
        description: 'Confirm offline invoicing decision and exact rehearsal date with stakeholder.',
        milestone: 'M1 · Alignment',
        priority: 'high',
        status: 'in-progress',
        dependencies: 'Client responses to Q-101, Q-104',
        relatedRequirementId: 'req-106',
      },
      {
        id: 'tsk-102',
        title: 'Design RBAC schema & supplier verification queue',
        description: 'Define Buyer, Supplier, and Admin permissions plus manual approval flow.',
        milestone: 'M2 · Architecture',
        priority: 'high',
        status: 'completed',
        dependencies: 'None',
        relatedRequirementId: 'req-103',
      },
      {
        id: 'tsk-103',
        title: 'Build supplier catalog & MOQ listing editor',
        description: 'Create responsive SKU listing forms with bulk pricing tiers.',
        milestone: 'M3 · Core MVP',
        priority: 'high',
        status: 'in-progress',
        dependencies: 'TSK-102',
        relatedRequirementId: 'req-101',
      },
      {
        id: 'tsk-104',
        title: 'Implement RFQ negotiation thread & status machine',
        description: 'Support quote requests, counter-offers, accept/decline states, and audit trail.',
        milestone: 'M3 · Core MVP',
        priority: 'high',
        status: 'pending',
        dependencies: 'TSK-103',
        relatedRequirementId: 'req-102',
      },
      {
        id: 'tsk-105',
        title: 'Seed trade show demo dataset & QA sweep',
        description: 'Verify desktop/mobile layout, permissions, and empty states before booth rehearsal.',
        milestone: 'M4 · Launch Readiness',
        priority: 'medium',
        status: 'pending',
        dependencies: 'TSK-104',
        relatedRequirementId: 'req-101',
      },
    ],
  },
  {
    id: 'prj-helix',
    name: 'Helix Dental Patient Portal',
    category: 'Mobile & Web',
    status: 'analyzed',
    clarityScore: 68,
    riskLevel: 'high',
    completeness: 61,
    updatedAt: '2026-12-26T11:15:00Z',
    description:
      'Multi-clinic dental scheduling, insurance card upload, SMS reminders, and clinician daily schedule notes.',
    objectives: 'Reduce missed appointments by 30% with self-service rescheduling and automated reminders.',
    techPreferences: 'React Native / Web, Node or FastAPI, Encrypted Blob Storage',
    additionalContext: 'Requires healthcare privacy review prior to live patient onboarding.',
    rawClientMessage:
      'Looking to build a patient portal and mobile app for our dental clinics. Patients should book/reschedule appointments, upload insurance cards, and get SMS reminders. Doctors need a daily schedule view and quick notes. Should be super secure and compliant, integrate with our current calendar tool (we will confirm which one next week), and feel calm and trustworthy.',
    requirements: [
      {
        id: 'req-201',
        classification: 'confirmed',
        priority: 'high',
        confidence: 95,
        title: 'Patient self-service booking & rescheduling',
        interpretation: 'Patients view open clinic slots and book or move appointments without calling reception.',
        evidence: 'Patients should book/reschedule appointments',
        explanation: 'Clearly stated core patient workflow.',
        relatedQuestionId: null,
      },
      {
        id: 'req-202',
        classification: 'confirmed',
        priority: 'medium',
        confidence: 91,
        title: 'Insurance card upload & SMS reminders',
        interpretation: 'Secure document upload plus outbound SMS notifications before visits.',
        evidence: 'upload insurance cards, and get SMS reminders',
        explanation: 'Concrete feature expectations.',
        relatedQuestionId: null,
      },
      {
        id: 'req-203',
        classification: 'unclear',
        priority: 'high',
        confidence: 52,
        title: 'Unspecified clinic calendar integration',
        interpretation: 'Existing calendar vendor is unknown, blocking API design.',
        evidence: 'integrate with our current calendar tool (we will confirm which one next week)',
        explanation: 'Major technical dependency left unresolved.',
        relatedQuestionId: 'q-201',
      },
      {
        id: 'req-204',
        classification: 'missing',
        priority: 'critical',
        confidence: 0,
        title: 'Regulatory compliance jurisdiction',
        interpretation: '"Super secure and compliant" does not name HIPAA, GDPR, or local healthcare mandates.',
        evidence: null,
        explanation: 'Dictates encryption, BAA agreements, audit logs, and hosting region.',
        relatedQuestionId: 'q-202',
      },
    ],
    signals: {
      vaguePhrases: [
        { phrase: 'super secure and compliant', note: 'Must identify specific regulation (HIPAA / GDPR / etc.).' },
        { phrase: 'feel calm and trustworthy', note: 'Subjective aesthetic direction; gather moodboard references.' },
      ],
      contradictions: [],
      scopeRisks: ['Calendar vendor may lack modern webhooks or API access.'],
      dependencies: ['Existing clinic scheduling vendor API docs.'],
      technicalUncertainties: ['iOS/Android native app vs. installable responsive PWA.'],
      assumptions: ['English-only SMS reminders for initial rollout.'],
      constraints: ['Encrypted storage required for uploaded insurance card images.'],
    },
    brief: {
      overview: 'Patient-facing scheduling portal and clinician daily schedule console across multiple dental clinics.',
      problemStatement: 'Front-desk phone volume and manual reminder calls drive scheduling friction and missed appointments.',
      objectives: 'Launch digital booking, insurance capture, and automated SMS reminders.',
      functionalRequirements: '• Appointment booking/rescheduling.\n• Insurance card upload.\n• Automated SMS notifications.\n• Doctor daily schedule & visit notes.',
      nonFunctionalRequirements: '• Encryption in transit & at rest.\n• Accessible WCAG AA contrast.\n• Role-scoped audit logging.',
      techStack: 'React / PWA or React Native, FastAPI, PostgreSQL, Twilio SMS.',
      scope: 'Patient booking portal, SMS alerts, insurance upload, clinician schedule.',
      outOfScope: 'Full electronic health records (EHR), billing claims clearinghouse.',
      deliverables: 'Responsive portal MVP, SMS integration adapter, security review packet.',
      assumptions: 'Twilio or equivalent vendor approved by clinic IT.',
      constraints: 'Dependent on clinic compliance review.',
      dependencies: 'Confirmation of legacy calendar software vendor.',
      acceptanceCriteria: 'Patients complete booking in under 60 seconds; SMS delivery confirmed.',
    },
    clarifications: [
      {
        id: 'q-201',
        category: 'Integration',
        priority: 'high',
        status: 'unresolved',
        question: 'Which exact clinic calendar/practice-management tool must sync with the portal?',
        reason: 'Determines API feasibility and sync latency.',
        relatedRequirementId: 'req-203',
        suggestedFormat: 'Vendor name + edition/plan',
      },
      {
        id: 'q-202',
        category: 'Compliance',
        priority: 'high',
        status: 'unresolved',
        question: 'Which healthcare privacy standard applies (e.g., HIPAA in US, GDPR in EU, DPDP in India)?',
        reason: 'Drives mandatory BAA, residency, and audit requirements.',
        relatedRequirementId: 'req-204',
        suggestedFormat: 'Jurisdiction + compliance checklist owner',
      },
    ],
    roadmap: [
      {
        id: 'tsk-201',
        title: 'Confirm calendar vendor & compliance standard',
        description: 'Unblock architecture before writing sync adapters.',
        milestone: 'M1 · Discovery',
        priority: 'high',
        status: 'pending',
        dependencies: 'Q-201, Q-202',
        relatedRequirementId: 'req-203',
      },
      {
        id: 'tsk-202',
        title: 'Build patient slot booking & reschedule UI',
        description: 'Mobile-first flow with SMS reminder preferences.',
        milestone: 'M2 · Patient App',
        priority: 'high',
        status: 'in-progress',
        dependencies: 'None',
        relatedRequirementId: 'req-201',
      },
    ],
  },
  {
    id: 'prj-orbit',
    name: 'Orbit Support Copilot',
    category: 'AI Platform',
    status: 'analyzed',
    clarityScore: 89,
    riskLevel: 'low',
    completeness: 86,
    updatedAt: '2026-12-24T09:05:00Z',
    description:
      'Human-in-the-loop support copilot retrieving cited answers from Notion to draft Zendesk and Slack responses.',
    objectives: 'Cut median first-response time by 40% without sacrificing answer accuracy or human review.',
    techPreferences: 'React, Python, Vector Search, Zendesk & Slack APIs',
    additionalContext: 'Strict human-review guardrail required on every outbound response.',
    rawClientMessage:
      'Our support team answers 800 tickets a week across Zendesk and Slack. Build an internal copilot that pulls answers from our Notion wiki and drafts replies with citations. Managers want analytics on deflection rate and response times. Must NOT send anything automatically without human review. Budget is flexible if ROI is clear.',
    requirements: [
      {
        id: 'req-301',
        classification: 'confirmed',
        priority: 'high',
        confidence: 97,
        title: 'Cited Notion retrieval for draft replies',
        interpretation: 'Generate response drafts grounded exclusively in Notion wiki pages with inline links.',
        evidence: 'pulls answers from our Notion wiki and drafts replies with citations',
        explanation: 'Clear source of truth and output UX expectation.',
        relatedQuestionId: null,
      },
      {
        id: 'req-302',
        classification: 'confirmed',
        priority: 'critical',
        confidence: 99,
        title: 'Strict human-in-the-loop send guardrail',
        interpretation: 'Zero automated replies may be sent directly to customers without agent approval.',
        evidence: 'Must NOT send anything automatically without human review',
        explanation: 'Explicit safety constraint.',
        relatedQuestionId: null,
      },
      {
        id: 'req-303',
        classification: 'missing',
        priority: 'medium',
        confidence: 0,
        title: 'Notion refresh cadence & stale doc handling',
        interpretation: 'No rule specified for how quickly updated wiki articles re-index.',
        evidence: null,
        explanation: 'Prevents outdated policy citations.',
        relatedQuestionId: 'q-301',
      },
    ],
    signals: {
      vaguePhrases: [
        { phrase: 'Budget is flexible if ROI is clear', note: 'Establish target ROI metric early.' },
      ],
      contradictions: [],
      scopeRisks: ['Stale Notion docs can undermine trust in citations.'],
      dependencies: ['Notion workspace read-only integration token.'],
      technicalUncertainties: ['Preferred LLM hosting boundary (VPC vs. managed API).'],
      assumptions: ['English tickets represent >90% of weekly volume.'],
      constraints: ['No autonomous message transmission permitted.'],
    },
    brief: {
      overview: 'Internal AI drafting copilot for support agents working inside Zendesk and Slack with verified Notion citations.',
      problemStatement: 'Agents spend repetitive time searching sprawling Notion pages for policy answers.',
      objectives: 'Accelerate ticket drafting while preserving 100% human approval.',
      functionalRequirements: '• Notion indexer with source links.\n• Draft reply panel for Zendesk & Slack.\n• Deflection and response-time analytics.',
      nonFunctionalRequirements: '• Zero auto-send capability in MVP.\n• Citation click-through to exact source page.',
      techStack: 'React, FastAPI, Postgres + pgvector, Slack/Zendesk webhooks.',
      scope: 'Ingestion, citation drafts, human approval, manager metrics.',
      outOfScope: 'Autonomous customer-facing chatbot.',
      deliverables: 'Copilot workspace, ingestion sync job, analytics dashboard.',
      assumptions: 'Support leads curate canonical Notion spaces.',
      constraints: 'Mandatory human review prior to send.',
      dependencies: 'API credentials for Zendesk, Slack, and Notion.',
      acceptanceCriteria: 'Every generated draft shows at least one clickable citation link.',
    },
    clarifications: [
      {
        id: 'q-301',
        category: 'Data Freshness',
        priority: 'medium',
        status: 'resolved',
        question: 'Should Notion wiki updates re-index hourly or immediately via webhook?',
        reason: 'Prevents agents from citing deprecated pricing or policy docs.',
        relatedRequirementId: 'req-303',
        suggestedFormat: 'Hourly vs. real-time webhook',
      },
    ],
    roadmap: [
      {
        id: 'tsk-301',
        title: 'Build Notion connector & citation index',
        description: 'Extract clean markdown blocks with deep-link URLs.',
        milestone: 'M1 · Knowledge',
        priority: 'high',
        status: 'completed',
        dependencies: 'None',
        relatedRequirementId: 'req-301',
      },
      {
        id: 'tsk-302',
        title: 'Implement human-approval draft composer',
        description: 'Prevent auto-send and log agent edits for accuracy review.',
        milestone: 'M2 · Safety & UX',
        priority: 'high',
        status: 'completed',
        dependencies: 'TSK-301',
        relatedRequirementId: 'req-302',
      },
    ],
  },
];

export const INITIAL_HISTORY = [
  {
    id: 'hist-1',
    projectId: 'prj-vanguard',
    projectName: 'Vanguard B2B Marketplace',
    date: '2026-12-27T16:40:00Z',
    clarityScore: 76,
    riskLevel: 'medium',
    confirmed: 3,
    unclear: 3,
    missing: 2,
    status: 'completed',
    note: 'Demo baseline run — identified timeline vs. payout ambiguity.',
  },
  {
    id: 'hist-2',
    projectId: 'prj-helix',
    projectName: 'Helix Dental Patient Portal',
    date: '2026-12-26T11:15:00Z',
    clarityScore: 68,
    riskLevel: 'high',
    confirmed: 2,
    unclear: 1,
    missing: 1,
    status: 'completed',
    note: 'Flagged missing compliance jurisdiction and calendar vendor.',
  },
  {
    id: 'hist-3',
    projectId: 'prj-orbit',
    projectName: 'Orbit Support Copilot',
    date: '2026-12-24T09:05:00Z',
    clarityScore: 89,
    riskLevel: 'low',
    confirmed: 2,
    unclear: 0,
    missing: 1,
    status: 'completed',
    note: 'High clarity with strict human-in-the-loop constraint.',
  },
  {
    id: 'hist-4',
    projectId: 'prj-vanguard',
    projectName: 'Vanguard B2B Marketplace',
    date: '2026-12-22T14:20:00Z',
    clarityScore: 59,
    riskLevel: 'high',
    confirmed: 2,
    unclear: 4,
    missing: 3,
    status: 'completed',
    note: 'Initial raw email capture prior to stakeholder discovery call.',
  },
];

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'ntf-1',
    type: 'analysis',
    title: 'Demo analysis ready: Vanguard B2B Marketplace',
    body: 'Clarity score reached 76/100. 3 unclear phrases and 2 missing requirements flagged for review.',
    time: '2 hours ago',
    read: false,
    route: '/app/analysis/prj-vanguard',
  },
  {
    id: 'ntf-2',
    type: 'clarification',
    title: '3 high-priority questions awaiting client input',
    body: 'Trade show date, Stripe payout timing, and supplier verification criteria remain unresolved.',
    time: '5 hours ago',
    read: false,
    route: '/app/questions/prj-vanguard',
  },
  {
    id: 'ntf-3',
    type: 'success',
    title: 'BriefReady voice engine prepared',
    body: 'Speech recognition is enabled by default. Microphone permission is requested only when you click Listen.',
    time: 'Today',
    read: true,
    route: '/app/assistant',
  },
  {
    id: 'ntf-4',
    type: 'project',
    title: 'Orbit Support Copilot milestone completed',
    body: 'Human-approval draft composer marked completed in Development Roadmap.',
    time: '2 days ago',
    read: true,
    route: '/app/roadmap/prj-orbit',
  },
];

export const ANALYSIS_STAGES = [
  { id: 'understand', title: 'Understanding client request', detail: 'Tokenizing actors, deliverables, and stated outcomes.' },
  { id: 'extract', title: 'Extracting requirements', detail: 'Isolating functional, non-functional, and constraint clauses.' },
  { id: 'classify', title: 'Classifying information', detail: 'Sorting items into Confirmed, Unclear, and Missing buckets.' },
  { id: 'ambiguity', title: 'Detecting ambiguity', detail: 'Scanning for vague qualifiers like "ASAP", "modern", or "maybe".' },
  { id: 'missing', title: 'Identifying missing information', detail: 'Checking against launch readiness, security, and edge cases.' },
  { id: 'contradictions', title: 'Detecting contradictions', detail: 'Cross-checking timeline promises against implied scope.' },
  { id: 'risks', title: 'Identifying risks', detail: 'Highlighting integration blockers and compliance unknowns.' },
  { id: 'prepare', title: 'Preparing project intelligence', detail: 'Assembling Brief Studio draft, questions, and roadmap.' },
];

/**
 * Deterministic client-side demo analyzer used ONLY in frontend-only mode.
 * Clearly tagged as simulated (`isSimulated: true`) so the UI never claims
 * real server-side AI inference ran.
 */
export function buildSimulatedAnalysis(projectInput) {
  const text = (projectInput.rawClientMessage || projectInput.description || '').trim();
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);

  const vagueMatches = ['asap', 'fast', 'modern', 'maybe', 'later', 'super', 'flexible', 'sometime', 'simple', 'nice']
    .filter((w) => text.toLowerCase().includes(w))
    .map((phrase) => ({
      phrase,
      note: `Qualifier "${phrase}" lacks measurable acceptance criteria in the client statement.`,
    }));

  const confirmed = sentences.slice(0, 3).map((s, idx) => ({
    id: `req-sim-c-${idx + 1}`,
    classification: 'confirmed',
    priority: idx === 0 ? 'high' : 'medium',
    confidence: 88 - idx * 4,
    title: s.length > 56 ? `${s.slice(0, 56).trim()}…` : s,
    interpretation: `Extracted client expectation based on explicit wording: ${s}`,
    evidence: s,
    explanation: 'Directly stated in the provided client input (demo heuristic extraction).',
    relatedQuestionId: null,
  }));

  const unclear = vagueMatches.slice(0, 2).map((m, idx) => ({
    id: `req-sim-u-${idx + 1}`,
    classification: 'unclear',
    priority: 'high',
    confidence: 55,
    title: `Clarify "${m.phrase}" expectation`,
    interpretation: m.note,
    evidence: m.phrase,
    explanation: 'Ambiguous phrasing detected by frontend demo scanner.',
    relatedQuestionId: `q-sim-${idx + 1}`,
  }));

  const missing = [
    {
      id: 'req-sim-m-1',
      classification: 'missing',
      priority: 'high',
      confidence: 0,
      title: 'Target launch date & milestone schedule',
      interpretation: 'No concrete calendar deadline or phased rollout date is recorded.',
      evidence: null,
      explanation: 'Standard launch readiness check (demo rule).',
      relatedQuestionId: 'q-sim-3',
    },
    {
      id: 'req-sim-m-2',
      classification: 'missing',
      priority: 'medium',
      confidence: 0,
      title: 'Authentication, roles & security boundaries',
      interpretation: 'Confirm user roles and data-isolation expectations before implementation.',
      evidence: null,
      explanation: 'Standard architecture completeness check (demo rule).',
      relatedQuestionId: 'q-sim-4',
    },
  ];

  const requirements = [...confirmed, ...unclear, ...missing];
  const clarityScore = Math.max(48, Math.min(88, 66 + confirmed.length * 6 - unclear.length * 6));

  return {
    isSimulated: true,
    clarityScore,
    completeness: Math.min(92, clarityScore - 4),
    riskLevel: clarityScore >= 80 ? 'low' : clarityScore >= 65 ? 'medium' : 'high',
    requirements,
    signals: {
      vaguePhrases: vagueMatches.length
        ? vagueMatches
        : [{ phrase: 'No classic vague terms flagged', note: 'Still verify measurable KPIs during kickoff.' }],
      contradictions:
        text.toLowerCase().includes('asap') && (text.toLowerCase().includes('ai') || text.toLowerCase().includes('secure'))
          ? [{ summary: 'Accelerated timeline vs. complex capability', impact: 'Requires phased MVP cutline.' }]
          : [],
      scopeRisks: ['Demo estimate: validate third-party APIs and security mandates before sprint 1.'],
      dependencies: ['Stakeholder sign-off on priority cutline and copy assets.'],
      technicalUncertainties: ['Expected traffic scale, integrations, and hosting preferences.'],
      assumptions: ['English UI and single primary tenant for initial demo build.'],
      constraints: [projectInput.additionalContext || 'Standard responsive web delivery.'],
    },
    brief: {
      overview: projectInput.description || `Structured MVP brief derived from client input for ${projectInput.name}.`,
      problemStatement: 'Unstructured request captured from client message requires scoped, testable deliverables.',
      objectives: projectInput.objectives || 'Deliver a clear, development-ready MVP aligned with stakeholder goals.',
      functionalRequirements: confirmed.map((c) => `• ${c.title}`).join('\n') || '• Confirm core user workflows.',
      nonFunctionalRequirements: '• Responsive across desktop, tablet, and mobile.\n• Accessible contrast and keyboard support.',
      techStack: projectInput.techPreferences || 'React, Vite, FastAPI (planned), PostgreSQL (planned).',
      scope: 'Core workflows explicitly requested in client input.',
      outOfScope: 'Deferred speculative enhancements pending Phase 2 review.',
      deliverables: 'Interactive MVP, documentation brief, and QA verification checklist.',
      assumptions: 'Single-language MVP with seeded demo records until live APIs connect.',
      constraints: projectInput.additionalContext || 'Subject to stakeholder approval of launch date.',
      dependencies: 'Client answers to clarification questions.',
      acceptanceCriteria: 'All confirmed requirements pass end-to-end walkthrough without blockers.',
    },
    clarifications: [
      {
        id: 'q-sim-1',
        category: 'Clarity',
        priority: 'high',
        status: 'unresolved',
        question: 'Can you share measurable criteria or a concrete example for the key priority workflow?',
        reason: 'Replaces subjective wording with testable acceptance checks.',
        relatedRequirementId: unclear[0]?.id || null,
        suggestedFormat: 'Short bullet list or reference link',
      },
      {
        id: 'q-sim-2',
        category: 'Scope',
        priority: 'medium',
        status: 'unresolved',
        question: 'Which requested capabilities are strictly required for v1 versus Phase 2?',
        reason: 'Prevents timeline slippage before development starts.',
        relatedRequirementId: unclear[1]?.id || null,
        suggestedFormat: 'Must-have vs. Nice-to-have table',
      },
      {
        id: 'q-sim-3',
        category: 'Timeline',
        priority: 'high',
        status: 'unresolved',
        question: 'What is the target delivery date and any hard external demo milestone?',
        reason: 'Anchors sprint sequencing and release readiness.',
        relatedRequirementId: 'req-sim-m-1',
        suggestedFormat: 'YYYY-MM-DD',
      },
      {
        id: 'q-sim-4',
        category: 'Security & Access',
        priority: 'medium',
        status: 'unresolved',
        question: 'Which user roles and privacy/compliance requirements apply at launch?',
        reason: 'Shapes authentication and data access architecture.',
        relatedRequirementId: 'req-sim-m-2',
        suggestedFormat: 'Role list + applicable standard',
      },
    ],
    roadmap: [
      {
        id: 'tsk-sim-1',
        title: 'Confirm clarification answers & MVP cutline',
        description: 'Resolve high-priority questions before committing engineering estimates.',
        milestone: 'M1 · Alignment',
        priority: 'high',
        status: 'in-progress',
        dependencies: 'Client review',
        relatedRequirementId: 'req-sim-m-1',
      },
      {
        id: 'tsk-sim-2',
        title: 'Prototype primary client workflow',
        description: 'Build interactive screens covering top confirmed requirements.',
        milestone: 'M2 · Core MVP',
        priority: 'high',
        status: 'pending',
        dependencies: 'TSK-1',
        relatedRequirementId: confirmed[0]?.id || null,
      },
      {
        id: 'tsk-sim-3',
        title: 'Verification, responsive sweep & demo handoff',
        description: 'Run desktop/mobile QA and review acceptance criteria.',
        milestone: 'M3 · Launch',
        priority: 'medium',
        status: 'pending',
        dependencies: 'TSK-2',
        relatedRequirementId: null,
      },
    ],
  };
}
