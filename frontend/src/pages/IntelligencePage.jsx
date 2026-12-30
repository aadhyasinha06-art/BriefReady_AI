import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Gauge,
  GitBranch,
  HelpCircle,
  Layers,
  Quote,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { EmptyState, RingGauge } from '../components/ui';
import { useApp } from '../context/AppContext';

const SECTIONS = [
  { id: 'overview', label: '01 Overview' },
  { id: 'classification', label: '02 Classification' },
  { id: 'vague', label: '03 Vague Phrases' },
  { id: 'missing', label: '04 Missing Decisions' },
  { id: 'clarity', label: '05 Clarity Score' },
  { id: 'risks', label: '06 Scope Risks' },
  { id: 'contradictions', label: '07 Contradictions & Deps' },
  { id: 'boundaries', label: '08 Scope Boundaries' },
];

function ListBlock({ items, emptyText }) {
  if (!items || items.length === 0) {
    return <span className="mono-meta">{emptyText}</span>;
  }
  return (
    <ul style={{ paddingLeft: 16, display: 'grid', gap: 4, fontSize: 13.5, color: 'var(--text-secondary)' }}>
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

function severityBadgeClass(sev) {
  const s = String(sev || '').toLowerCase();
  if (s === 'high') return 'badge-missing';
  if (s === 'low') return 'badge-success';
  return 'badge-unclear';
}

export default function IntelligencePage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { projects, updateRequirementClassification, copyText } = useApp();
  const project = projects.find((p) => String(p.id) === String(id)) || projects[0];

  const initialSec = searchParams.get('section');
  const validSec = SECTIONS.some((s) => s.id === initialSec) ? initialSec : 'classification';
  const [activeSection, setActiveSection] = useState(validSec);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const filtered = useMemo(() => {
    if (!project) return [];
    return project.requirements.filter((r) => {
      if (filter !== 'all' && r.classification !== filter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.interpretation.toLowerCase().includes(q) ||
          (r.evidence || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [project, filter, search]);

  const activeReq = filtered.find((r) => r.id === selectedId) || filtered[0] || null;

  if (!project) {
    return (
      <AppShell>
        <EmptyState
          icon={Sparkles}
          title="No project selected"
          description="Create a project to inspect full 7-module AI requirement analysis."
          action={<Link to="/app/projects/new" className="btn btn-primary btn-sm">New Project</Link>}
        />
      </AppShell>
    );
  }

  const aa = project.aadhyaAnalysis || null;
  const overview = aa?.project_overview || {
    project_type: project.category,
    project_description: project.description,
    main_objective: project.objectives,
  };
  const details = aa?.extracted_details || null;
  const vaguePhrases = aa?.vague_detection?.vague_phrases || [];
  const missingDecisions = aa?.missing_decisions?.missing_decisions || [];
  const clarityObj = aa?.clarity_score || null;
  const risks = aa?.scope_risks?.risks || [];
  const contradictions = aa?.contradictions_dependencies?.contradictions || [];
  const dependencies = aa?.contradictions_dependencies?.dependencies || [];
  const boundaries = aa?.scope_boundaries || null;

  const moduleStatuses = [
    { num: '01', name: 'Requirement Classification', done: Boolean(aa?.requirement_classification) },
    { num: '02', name: 'Vague Phrase Detection', done: Boolean(aa?.vague_detection) },
    { num: '03', name: 'Missing Decision Detection', done: Boolean(aa?.missing_decisions) },
    { num: '04', name: 'Clarity Scoring', done: Boolean(aa?.clarity_score) },
    { num: '05', name: 'Scope Risk Detection', done: Boolean(aa?.scope_risks) },
    { num: '06', name: 'Contradictions & Dependencies', done: Boolean(aa?.contradictions_dependencies) },
    { num: '07', name: 'Scope Boundaries', done: Boolean(aa?.scope_boundaries) },
  ];

  const confirmed = project.requirements.filter((r) => r.classification === 'confirmed').length;
  const unclear = project.requirements.filter((r) => r.classification === 'unclear').length;
  const missing = project.requirements.filter((r) => r.classification === 'missing').length;

  return (
    <AppShell showProjectTabs>
      <div className="masthead">
        <div>
          <span className="kicker">04 / Intelligence Analysis</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>{project.name}</h1>
          <p className="page-subtitle">
            Structured outputs from all seven BriefReady analysis modules powered by Aadhya_AI_Files.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <RingGauge value={project.clarityScore} size={58} stroke={5} label="" />
          <Link to={`/app/analysis/${project.id}/run`} className="btn btn-primary btn-sm">
            <Sparkles size={13} /> Run 7-Module Analysis
          </Link>
        </div>
      </div>

      {/* 7-Module Aadhya Execution Status Bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: 10,
          marginBottom: 16,
        }}
      >
        {moduleStatuses.map((mod) => (
          <div
            key={mod.num}
            className="panel"
            style={{
              padding: '10px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div className="mono-meta" style={{ fontSize: 9.5 }}>MODULE {mod.num}</div>
              <div style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {mod.name}
              </div>
            </div>
            <span className={`badge ${mod.done ? 'badge-success' : 'badge-draft'}`}>
              {mod.done ? 'COMPLETED' : 'PENDING'}
            </span>
          </div>
        ))}
      </div>

      {/* 8-Section Navigation Tabs */}
      <div
        className="panel"
        style={{
          padding: 8,
          marginBottom: 18,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
        }}
        role="tablist"
        aria-label="Analysis modules"
      >
        {SECTIONS.map((sec) => {
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveSection(sec.id)}
            >
              {sec.label}
            </button>
          );
        })}
      </div>

      {/* SECTION 01: PROJECT OVERVIEW */}
      {activeSection === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
          <section className="panel" style={{ padding: 22 }}>
            <span className="kicker">Project Overview</span>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginTop: 8 }}>{overview.project_type || 'Not specified'}</h2>
            <p style={{ marginTop: 10, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              {overview.project_description || 'No description extracted yet.'}
            </p>
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
              <div className="mono-meta">MAIN OBJECTIVE</div>
              <p style={{ marginTop: 4, fontSize: 13.5 }}>{overview.main_objective || 'Not specified'}</p>
            </div>
          </section>

          <section className="panel" style={{ padding: 22, display: 'grid', gap: 14 }}>
            <span className="kicker">Extracted Project Details</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="pane" style={{ padding: 12 }}>
                <div className="mono-meta">TIMELINE</div>
                <div style={{ marginTop: 4, fontSize: 13.5 }}>{details?.timeline || 'Not specified'}</div>
              </div>
              <div className="pane" style={{ padding: 12 }}>
                <div className="mono-meta">BUDGET</div>
                <div style={{ marginTop: 4, fontSize: 13.5 }}>{details?.budget || 'Not specified'}</div>
              </div>
            </div>
            <div>
              <div className="mono-meta" style={{ marginBottom: 4 }}>FEATURES ({details?.features?.length || 0})</div>
              <ListBlock items={details?.features} emptyText="None explicitly mentioned" />
            </div>
            <div>
              <div className="mono-meta" style={{ marginBottom: 4 }}>PAGES / SCREENS ({details?.pages?.length || 0})</div>
              <ListBlock items={details?.pages} emptyText="None explicitly mentioned" />
            </div>
            <div>
              <div className="mono-meta" style={{ marginBottom: 4 }}>TECHNOLOGIES ({details?.technologies?.length || 0})</div>
              <ListBlock items={details?.technologies} emptyText="None explicitly mentioned" />
            </div>
            <div>
              <div className="mono-meta" style={{ marginBottom: 4 }}>RESPONSIBILITIES ({details?.responsibilities?.length || 0})</div>
              <ListBlock items={details?.responsibilities} emptyText="None explicitly assigned" />
            </div>
            <div>
              <div className="mono-meta" style={{ marginBottom: 4 }}>DEPENDENCIES ({details?.dependencies?.length || 0})</div>
              <ListBlock items={details?.dependencies} emptyText="None explicitly mentioned" />
            </div>
          </section>
        </div>
      )}

      {/* SECTION 02: REQUIREMENT CLASSIFICATION (Signature 3-Pane Inspector) */}
      {activeSection === 'classification' && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: `All (${project.requirements.length})` },
                { id: 'confirmed', label: `Confirmed (${confirmed})` },
                { id: 'unclear', label: `Unclear (${unclear})` },
                { id: 'missing', label: `Missing (${missing})` },
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`btn btn-sm ${filter === b.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFilter(b.id)}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <div style={{ position: 'relative', minWidth: 220, flex: '1 1 220px', maxWidth: 320 }}>
              <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input className="input" style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7 }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search requirements…" />
            </div>
          </div>

          <div className="rb-intel-panes">
            <div className="panel" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)', fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)' }}>
                INDEX · {filtered.length} ITEMS
              </div>
              <div style={{ maxHeight: 520, overflowY: 'auto' }}>
                {filtered.length === 0 ? (
                  <div style={{ padding: 20, fontSize: 12.5, color: 'var(--text-muted)' }}>No matching requirements.</div>
                ) : (
                  filtered.map((req, idx) => {
                    const sel = activeReq?.id === req.id;
                    return (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => setSelectedId(req.id)}
                        style={{
                          width: '100%',
                          padding: '12px 14px',
                          textAlign: 'left',
                          border: 'none',
                          borderBottom: '1px solid var(--border-subtle)',
                          borderLeft: sel ? '2px solid var(--accent-cyan)' : '2px solid transparent',
                          background: sel ? 'var(--accent-cyan-soft)' : 'transparent',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                          <span className="mono-meta" style={{ fontSize: 10 }}>REQ-{String(idx + 1).padStart(2, '0')}</span>
                          <span className={`badge badge-${req.classification}`}>{req.classification}</span>
                        </div>
                        <strong style={{ fontSize: 13, lineHeight: 1.35, color: 'var(--text-primary)' }}>{req.title}</strong>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="panel" style={{ padding: 24, minHeight: 340 }}>
              {!activeReq ? (
                <div className="mono-meta">Select a requirement to inspect evidence and reasoning.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, paddingBottom: 12, borderBottom: '1px solid var(--border-subtle)' }}>
                    <span className={`badge badge-${activeReq.classification}`}>{activeReq.classification}</span>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyText(`${activeReq.title}\n${activeReq.explanation}`, 'Requirement copied')}>
                      <Copy size={12} /> Copy
                    </button>
                  </div>
                  <div>
                    <div className="mono-meta">REQUIREMENT</div>
                    <h2 style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{activeReq.title}</h2>
                  </div>
                  <div style={{ padding: 14, border: '1px solid var(--border-default)', background: 'var(--bg-canvas)' }}>
                    <div className="mono-meta" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <Quote size={12} /> SUPPORTING EVIDENCE
                    </div>
                    {activeReq.evidence ? (
                      <p style={{ fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.6 }}>“{activeReq.evidence}”</p>
                    ) : (
                      <p style={{ fontSize: 13, color: 'var(--status-missing)' }}>No supporting quote present in original request.</p>
                    )}
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                    <div className="mono-meta" style={{ marginBottom: 4 }}>CLASSIFICATION REASON</div>
                    {activeReq.explanation}
                  </div>
                  <div style={{ paddingTop: 12, borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--text-muted)' }}>
                      <span>RECLASSIFY</span>
                      <select className="select" style={{ width: 'auto', padding: '5px 10px', fontSize: 12 }} value={activeReq.classification} onChange={(e) => updateRequirementClassification(project.id, activeReq.id, e.target.value)}>
                        <option value="confirmed">Confirmed</option>
                        <option value="unclear">Unclear</option>
                        <option value="missing">Missing</option>
                      </select>
                    </label>
                    <Link to={`/app/questions/${project.id}`} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent-cyan)' }}>
                      <HelpCircle size={13} /> Clarification Center
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <aside className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <span className="kicker">Summary Telemetry</span>
              <div className="pane" style={{ padding: 12 }}>
                <div className="mono-meta">VAGUE PHRASES</div>
                <div className="num-display" style={{ fontSize: 22, color: 'var(--status-unclear)', marginTop: 2 }}>{vaguePhrases.length}</div>
              </div>
              <div className="pane" style={{ padding: 12 }}>
                <div className="mono-meta">MISSING DECISIONS</div>
                <div className="num-display" style={{ fontSize: 22, color: 'var(--status-missing)', marginTop: 2 }}>{missingDecisions.length}</div>
              </div>
              <div className="pane" style={{ padding: 12 }}>
                <div className="mono-meta">SCOPE RISKS</div>
                <div className="num-display" style={{ fontSize: 22, marginTop: 2 }}>{risks.length}</div>
              </div>
              <div className="pane" style={{ padding: 12 }}>
                <div className="mono-meta">CONTRADICTIONS</div>
                <div className="num-display" style={{ fontSize: 22, marginTop: 2 }}>{contradictions.length}</div>
              </div>
            </aside>
          </div>
        </>
      )}

      {/* SECTION 03: VAGUE PHRASES */}
      {activeSection === 'vague' && (
        vaguePhrases.length === 0 ? (
          <EmptyState icon={AlertTriangle} title="No vague phrases reported" description="Module 2 returned an empty list for this analysis (or run the 7-module pipeline to populate)." />
        ) : (
          <div className="ledger">
            {vaguePhrases.map((v, idx) => (
              <div key={idx} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <span className="badge badge-unclear">“{v.phrase}”</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => copyText(v.clarification_question, 'Question copied')}>
                    <Copy size={12} /> Copy Question
                  </button>
                </div>
                <div style={{ padding: 10, border: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)', fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
                  {v.evidence || 'No supporting sentence provided.'}
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}><strong>Why ambiguous:</strong> {v.reason}</div>
                <div style={{ fontSize: 13.5, color: 'var(--accent-cyan)' }}><strong>Clarification Question:</strong> {v.clarification_question}</div>
              </div>
            ))}
          </div>
        )
      )}

      {/* SECTION 04: MISSING DECISIONS */}
      {activeSection === 'missing' && (
        missingDecisions.length === 0 ? (
          <EmptyState icon={HelpCircle} title="No missing decisions reported" description="Module 3 returned an empty list for this analysis." />
        ) : (
          <div className="ledger">
            {missingDecisions.map((m, idx) => (
              <div key={idx} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <strong style={{ fontSize: 15 }}>{m.decision}</strong>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => copyText(m.clarification_question, 'Question copied')}>
                    <Copy size={12} /> Copy
                  </button>
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}><strong>Reason:</strong> {m.reason}</div>
                <div style={{ fontSize: 13.5, color: 'var(--status-missing)' }}><strong>Potential Impact:</strong> {m.impact}</div>
                <div style={{ fontSize: 13.5, color: 'var(--accent-cyan)' }}><strong>Question:</strong> {m.clarification_question}</div>
              </div>
            ))}
          </div>
        )
      )}

      {/* SECTION 05: CLARITY SCORE */}
      {activeSection === 'clarity' && (
        !clarityObj ? (
          <EmptyState icon={Gauge} title="Clarity dimension breakdown unavailable" description="Run the 7-module analysis pipeline to generate the 5-dimension clarity score." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
            <section className="panel" style={{ padding: 26, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 14 }}>
              <RingGauge value={clarityObj.overall_score} size={150} stroke={11} label="/ 100" />
              <span className="badge badge-confirmed">{clarityObj.rating}</span>
              <div style={{ width: '100%', textAlign: 'left', marginTop: 8 }}>
                <div className="mono-meta" style={{ marginBottom: 4 }}>STRENGTHS</div>
                <ListBlock items={clarityObj.strengths} emptyText="None noted" />
              </div>
              <div style={{ width: '100%', textAlign: 'left' }}>
                <div className="mono-meta" style={{ marginBottom: 4 }}>IMPROVEMENTS</div>
                <ListBlock items={clarityObj.improvements} emptyText="None noted" />
              </div>
            </section>

            <section className="panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <span className="kicker">5 Clarity Dimensions (out of 20)</span>
              {(clarityObj.dimensions || []).map((d, i) => (
                <div key={i} className="pane" style={{ padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong style={{ fontSize: 14 }}>{d.dimension}</strong>
                    <span className="num-display" style={{ color: 'var(--accent-cyan)' }}>{d.score} / 20</span>
                  </div>
                  <div style={{ height: 6, background: 'var(--bg-canvas)', overflow: 'hidden', marginBottom: 8 }}>
                    <div style={{ width: `${(d.score / 20) * 100}%`, height: '100%', background: 'var(--accent-cyan)' }} />
                  </div>
                  <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{d.reason}</p>
                </div>
              ))}
            </section>
          </div>
        )
      )}

      {/* SECTION 06: SCOPE RISKS */}
      {activeSection === 'risks' && (
        risks.length === 0 ? (
          <EmptyState icon={ShieldAlert} title="No scope risks reported" description="Module 5 returned an empty risk list for this analysis." />
        ) : (
          <div className="ledger">
            {risks.map((r, i) => (
              <div key={i} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: 15 }}>{r.risk}</strong>
                  <span className={`badge ${severityBadgeClass(r.severity)}`}>{r.severity || 'Medium'}</span>
                </div>
                {r.evidence && (
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, padding: 8, background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}>
                    “{r.evidence}”
                  </div>
                )}
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}><strong>Impact:</strong> {r.impact}</div>
                <div style={{ fontSize: 13.5, color: 'var(--status-success)' }}><strong>Recommended Action:</strong> {r.recommended_action}</div>
              </div>
            ))}
          </div>
        )
      )}

      {/* SECTION 07: CONTRADICTIONS & DEPENDENCIES */}
      {activeSection === 'contradictions' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
          <section className="panel" style={{ padding: 20 }}>
            <span className="kicker">Contradictions ({contradictions.length})</span>
            {contradictions.length === 0 ? (
              <div style={{ marginTop: 14 }} className="mono-meta">No contradictions detected by Module 6.</div>
            ) : (
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {contradictions.map((c, i) => (
                  <div key={i} className="pane" style={{ padding: 14, display: 'grid', gap: 8 }}>
                    <strong style={{ fontSize: 14.5 }}>{c.issue}</strong>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--status-unclear)' }}>1: “{c.evidence_1}”</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--status-missing)' }}>2: “{c.evidence_2}”</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{c.explanation}</div>
                    <div style={{ fontSize: 13, color: 'var(--accent-cyan)' }}><strong>Question:</strong> {c.clarification_question}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel" style={{ padding: 20 }}>
            <span className="kicker">External Dependencies ({dependencies.length})</span>
            {dependencies.length === 0 ? (
              <div style={{ marginTop: 14 }} className="mono-meta">No external dependencies reported by Module 6.</div>
            ) : (
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {dependencies.map((d, i) => (
                  <div key={i} className="pane" style={{ padding: 14, display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <GitBranch size={14} style={{ color: 'var(--accent-cyan)' }} />
                      <strong style={{ fontSize: 14.5 }}>{d.dependency}</strong>
                    </div>
                    <div className="mono-meta">RELATED: {d.related_requirement || '—'}</div>
                    {d.evidence && <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>“{d.evidence}”</div>}
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}><strong>Reason:</strong> {d.reason}</div>
                    <div style={{ fontSize: 13, color: 'var(--status-unclear)' }}><strong>Impact:</strong> {d.impact}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 08: SCOPE BOUNDARIES */}
      {activeSection === 'boundaries' && (
        !boundaries ? (
          <EmptyState icon={Layers} title="Scope boundaries unavailable" description="Run the 7-module analysis pipeline to generate In-Scope, Out-of-Scope, and Not-Yet-Defined boundaries." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            {[
              { title: 'In-Scope', badge: 'badge-success', items: boundaries.in_scope || [], icon: CheckCircle2 },
              { title: 'Out-of-Scope', badge: 'badge-missing', items: boundaries.out_of_scope || [], icon: ShieldAlert },
              { title: 'Not Yet Defined', badge: 'badge-unclear', items: boundaries.not_yet_defined || [], icon: HelpCircle },
            ].map((col) => (
              <section key={col.title} className="panel" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span className={`badge ${col.badge}`}>{col.title}</span>
                  <span className="mono-meta">{col.items.length}</span>
                </div>
                {col.items.length === 0 ? (
                  <span className="mono-meta">Empty</span>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {col.items.map((it, i) => (
                      <div key={i} className="pane" style={{ padding: 12, display: 'grid', gap: 4 }}>
                        <strong style={{ fontSize: 13.5 }}>{it.item}</strong>
                        {it.evidence && (
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)' }}>
                            “{it.evidence}”
                          </div>
                        )}
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{it.reason}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        )
      )}

      <style>{`
        .rb-intel-panes {
          display: grid;
          grid-template-columns: minmax(220px, 270px) minmax(0, 1.35fr) minmax(200px, 240px);
          gap: 16px;
          align-items: start;
        }
        @media (max-width: 1120px) {
          .rb-intel-panes { grid-template-columns: 1fr; }
        }
      `}</style>
    </AppShell>
  );
}
