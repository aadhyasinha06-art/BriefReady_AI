import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, Copy, Edit3, FileText, Loader2, Printer, RefreshCw } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { EmptyState } from '../components/ui';
import { getProjectArtifactsRemote } from '../services/api';
import { resolveBriefFromArtifacts } from '../utils/studioBriefMapper';
import { useApp } from '../context/AppContext';

const REPORT_SECTIONS = [
  { key: 'overview', label: '01 · Project Overview' },
  { key: 'problemStatement', label: '02 · Problem Statement' },
  { key: 'objectives', label: '03 · Project Objectives' },
  { key: 'functionalRequirements', label: '04 · Functional Requirements' },
  { key: 'nonFunctionalRequirements', label: '05 · Non-Functional Requirements' },
  { key: 'techStack', label: '06 · Proposed Technology Stack' },
  { key: 'scope', label: '07 · Project Scope' },
  { key: 'outOfScope', label: '08 · Out-of-Scope Items' },
  { key: 'deliverables', label: '09 · Deliverables' },
  { key: 'assumptions', label: '10 · Assumptions' },
  { key: 'constraints', label: '11 · Constraints' },
  { key: 'dependencies', label: '12 · Dependencies' },
  { key: 'acceptanceCriteria', label: '13 · Acceptance Criteria' },
];

export default function FinalReportPage() {
  const { id } = useParams();
  const { projects, copyText } = useApp();
  const project = projects.find((p) => String(p.id) === String(id)) || projects[0];
  const remoteProjectId = project?.remoteProjectId ?? null;

  const [artifacts, setArtifacts] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!remoteProjectId) {
      setArtifacts(null);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getProjectArtifactsRemote(remoteProjectId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setArtifacts(data || null);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setError(err?.message || 'Unable to load final report from backend.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [remoteProjectId, attempt]);

  const resolved = useMemo(
    () => resolveBriefFromArtifacts(artifacts, project),
    [artifacts, project]
  );

  if (!project) {
    return (
      <AppShell>
        <EmptyState
          icon={FileText}
          title="No project selected"
          description="Choose a project to view its final 13-section specification report."
          action={<Link to="/app/projects" className="btn btn-primary btn-sm">Projects</Link>}
        />
      </AppShell>
    );
  }

  const buildReportMarkdown = () => {
    const header = `# ${project.name} — Final Project Specification\n\n`;
    const body = REPORT_SECTIONS.map(
      (s) => `## ${s.label}\n\n${resolved.brief[s.key] || 'Not specified'}\n`
    ).join('\n');
    const formatted = artifacts?.copy_ready_report
      ? `\n\n---\n\n${artifacts.copy_ready_report}`
      : '';
    return header + body + formatted;
  };

  return (
    <AppShell showProjectTabs>
      <div className="page-header no-print">
        <div>
          <span className="mono-eyebrow" style={{ color: 'var(--accent-primary)' }}>Final Report</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>{project.name}</h1>
          <p className="page-subtitle">
            Complete 13-section stakeholder specification preview with outline navigation, copy, and print/PDF export.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/app/brief/${project.id}`} className="btn btn-secondary btn-sm">
            <Edit3 size={13} /> Edit Brief
          </Link>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => copyText(buildReportMarkdown(), 'Complete 13-section report copied')}
          >
            <Copy size={13} /> Copy Report
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => window.print()}
            style={{
              background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
              borderColor: 'var(--accent-primary)',
              color: '#f8fafc',
            }}
          >
            <Printer size={13} /> Print / Export PDF
          </button>
        </div>
      </div>

      {loading && (
        <div className="surface-panel no-print" style={{ padding: 14, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Loader2 size={16} className="is-spinning" />
          <span>Loading full 13-section report from backend…</span>
        </div>
      )}

      {error && (
        <div className="surface-panel no-print" style={{ padding: 14, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-missing)' }}>
            <AlertCircle size={16} /> {error}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAttempt((a) => a + 1)}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      <div className="report-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 240px) minmax(0, 1fr)', gap: 22, alignItems: 'start' }}>
        <nav
          className="surface-panel no-print"
          style={{ padding: 12, position: 'sticky', top: 76, display: 'flex', flexDirection: 'column', gap: 2 }}
          aria-label="Report outline"
        >
          <div className="mono-meta" style={{ padding: '4px 10px 8px', fontWeight: 700 }}>
            REPORT OUTLINE
          </div>
          {REPORT_SECTIONS.map((s) => (
            <a
              key={s.key}
              href={`#report-sec-${s.key}`}
              style={{
                fontSize: 12,
                padding: '6px 10px',
                borderRadius: 'var(--radius-xs)',
                color: 'var(--text-secondary)',
              }}
            >
              {s.label}
            </a>
          ))}
          {artifacts?.copy_ready_report && (
            <a
              href="#report-sec-formatted"
              style={{
                fontSize: 12,
                padding: '6px 10px',
                borderRadius: 'var(--radius-xs)',
                color: 'var(--accent-cyan)',
                marginTop: 6,
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              Copy-Ready Report
            </a>
          )}
        </nav>

        <article
          className="surface-panel brief-paper"
          style={{
            padding: 'clamp(24px, 4vw, 48px)',
            background: 'var(--bg-paper)',
            display: 'flex',
            flexDirection: 'column',
            gap: 28,
          }}
        >
          <div style={{ paddingBottom: 20, borderBottom: '1px solid var(--border-default)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="mono-meta" style={{ color: 'var(--accent-cyan)' }}>BRIEFREADY 2.0 · FINAL SPECIFICATION</div>
              <h2 style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{project.name}</h2>
            </div>
            <span className={`badge ${resolved.source === 'user_edited' ? 'badge-success' : 'badge-confirmed'}`} style={{ alignSelf: 'center' }}>
              {resolved.source === 'user_edited' ? 'User-Edited Brief' : 'AI-Mapped Brief'}
            </span>
          </div>

          {REPORT_SECTIONS.map((s) => (
            <section key={s.key} id={`report-sec-${s.key}`} style={{ scrollMarginTop: 84 }}>
              <h3 style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--accent-cyan)', marginBottom: 8 }}>
                {s.label.toUpperCase()}
              </h3>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 14.5, lineHeight: 1.75, color: 'var(--text-primary)' }}>
                {resolved.brief[s.key] || 'Not specified'}
              </div>
            </section>
          ))}

          {artifacts?.copy_ready_report && (
            <section id="report-sec-formatted" style={{ paddingTop: 22, borderTop: '1px solid var(--border-default)', scrollMarginTop: 84 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h3 style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--status-success)' }}>
                  COPY-READY PROJECT REPORT
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm no-print"
                  onClick={() => copyText(artifacts.copy_ready_report, 'Copy-ready report copied')}
                >
                  <Copy size={12} /> Copy Text
                </button>
              </div>
              <pre
                style={{
                  padding: 16,
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  lineHeight: 1.6,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {artifacts.copy_ready_report}
              </pre>
            </section>
          )}
        </article>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .report-grid { grid-template-columns: 1fr !important; }
          .report-grid > nav { display: none !important; }
        }
      `}</style>
    </AppShell>
  );
}
