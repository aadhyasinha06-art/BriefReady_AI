import { useEffect, useState } from 'react';
import { CheckSquare, Copy, FileText, HelpCircle, Loader2, Sparkles, AlertTriangle } from 'lucide-react';
import {
  formatReportRemote,
  generateClarificationsRemote,
  generateDeliverablesRemote,
  generateProjectBriefRemote,
  getProjectArtifactsRemote,
} from '../../services/api';

const EMPTY_ARTIFACTS = {
  project_brief: null,
  deliverables: null,
  clarifications: null,
  copy_ready_report: null,
};

/**
 * Compact additive panel connecting Features 10–13 (Brief Generator,
 * Deliverables Checklist, Clarification Questions, Copy-Ready Report Formatter)
 * to the existing BriefReady Brief Studio.
 *
 * When `artifacts` and `onArtifactsChange` are supplied by a parent (BriefStudioPage),
 * both components share one single GET request and stay synchronized without
 * triggering duplicate API calls. Standalone usage remains supported.
 */
export default function AIArtifactsPanel({
  remoteProjectId,
  onCopy,
  artifacts: controlledArtifacts,
  onArtifactsChange,
}) {
  const isControlled = controlledArtifacts !== undefined;
  const [loadingKey, setLoadingKey] = useState(null);
  const [error, setError] = useState('');
  const [localArtifacts, setLocalArtifacts] = useState(EMPTY_ARTIFACTS);

  const artifacts = isControlled ? controlledArtifacts || EMPTY_ARTIFACTS : localArtifacts;

  useEffect(() => {
    if (isControlled || !remoteProjectId) return undefined;
    const controller = new AbortController();
    getProjectArtifactsRemote(remoteProjectId, controller.signal)
      .then((data) => {
        if (data && !controller.signal.aborted) setLocalArtifacts(data);
      })
      .catch(() => {
        // Offline or not yet generated — keep empty state
      });
    return () => controller.abort();
  }, [isControlled, remoteProjectId]);

  const applyArtifactPatch = (updater) => {
    if (isControlled) {
      if (typeof onArtifactsChange === 'function') {
        onArtifactsChange(updater);
      }
      return;
    }
    setLocalArtifacts(updater);
  };

  if (!remoteProjectId) {
    return (
      <section className="panel no-print" style={{ padding: 18, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="kicker">Additional AI Features (10–13)</span>
            <p className="mono-meta" style={{ marginTop: 4 }}>
              Run a live backend analysis on this project first to generate AI Brief, Deliverables, Clarifications, and Copy-Ready Report.
            </p>
          </div>
          <span className="badge badge-draft">Backend Project Required</span>
        </div>
      </section>
    );
  }

  const runAction = async (key, fn, applyResult) => {
    if (loadingKey) return;
    setLoadingKey(key);
    setError('');
    try {
      const res = await fn();
      applyResult(res);
    } catch (err) {
      setError(err?.message || `Action "${key}" failed.`);
    } finally {
      setLoadingKey(null);
    }
  };

  const hasBrief = Boolean(artifacts.project_brief);
  const hasDeliverables = Boolean(artifacts.deliverables);
  const hasClarifications = Boolean(artifacts.clarifications);
  const hasReport = Boolean(artifacts.copy_ready_report);

  return (
    <section className="panel no-print" style={{ padding: 20, marginBottom: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
        <div>
          <span className="kicker">Extended BriefReady AI Suite (Features 10–13)</span>
          <p className="mono-meta" style={{ marginTop: 3 }}>
            Generate each artifact independently to protect Gemini API quota. Formatting the final report uses 0 API calls.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={Boolean(loadingKey)}
            onClick={() =>
              runAction('brief', () => generateProjectBriefRemote(remoteProjectId), (res) =>
                applyArtifactPatch((prev) => ({ ...(prev || EMPTY_ARTIFACTS), project_brief: res }))
              )
            }
          >
            {loadingKey === 'brief' ? <Loader2 size={13} className="is-spinning" /> : <Sparkles size={13} />}
            <span>{hasBrief ? 'Regenerate Brief' : 'Generate AI Brief'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={Boolean(loadingKey) || !hasBrief}
            title={!hasBrief ? 'Generate AI Brief first' : undefined}
            onClick={() =>
              runAction('deliverables', () => generateDeliverablesRemote(remoteProjectId), (res) =>
                applyArtifactPatch((prev) => ({ ...(prev || EMPTY_ARTIFACTS), deliverables: res }))
              )
            }
          >
            {loadingKey === 'deliverables' ? <Loader2 size={13} className="is-spinning" /> : <CheckSquare size={13} />}
            <span>{hasDeliverables ? 'Regenerate Deliverables' : 'Generate Deliverables'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={Boolean(loadingKey) || !hasBrief}
            title={!hasBrief ? 'Generate AI Brief first' : undefined}
            onClick={() =>
              runAction('clarifications', () => generateClarificationsRemote(remoteProjectId), (res) =>
                applyArtifactPatch((prev) => ({ ...(prev || EMPTY_ARTIFACTS), clarifications: res }))
              )
            }
          >
            {loadingKey === 'clarifications' ? <Loader2 size={13} className="is-spinning" /> : <HelpCircle size={13} />}
            <span>{hasClarifications ? 'Regenerate Questions' : 'Generate Questions'}</span>
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={Boolean(loadingKey) || !hasBrief || !hasDeliverables || !hasClarifications}
            title={!hasBrief || !hasDeliverables || !hasClarifications ? 'Generate Brief, Deliverables, and Questions first' : 'Pure Python formatting (0 Gemini calls)'}
            onClick={() =>
              runAction('report', () => formatReportRemote(remoteProjectId), (res) =>
                applyArtifactPatch((prev) => ({ ...(prev || EMPTY_ARTIFACTS), copy_ready_report: res.copy_ready_report }))
              )
            }
          >
            {loadingKey === 'report' ? <Loader2 size={13} className="is-spinning" /> : <FileText size={13} />}
            <span>Format Report</span>
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: 12, marginBottom: 14, border: '1px solid var(--status-missing-border)', background: 'var(--status-missing-bg)', fontSize: 12.5, display: 'flex', gap: 8 }}>
          <AlertTriangle size={15} style={{ color: 'var(--status-missing)', flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {(hasBrief || hasDeliverables || hasClarifications || hasReport) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
          {hasBrief && (
            <div className="pane" style={{ padding: 14 }}>
              <div className="mono-meta" style={{ color: 'var(--accent-cyan)', marginBottom: 6 }}>
                FEATURE 10 · AI PROJECT BRIEF
              </div>
              <strong style={{ fontSize: 14 }}>{artifacts.project_brief.project_title}</strong>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                {artifacts.project_brief.project_overview}
              </p>
              <div className="mono-meta" style={{ marginTop: 8 }}>
                {artifacts.project_brief.confirmed_requirements?.length || 0} confirmed ·{' '}
                {artifacts.project_brief.in_scope?.length || 0} in-scope ·{' '}
                {artifacts.project_brief.out_of_scope?.length || 0} out-of-scope
              </div>
            </div>
          )}

          {hasDeliverables && (
            <div className="pane" style={{ padding: 14 }}>
              <div className="mono-meta" style={{ color: 'var(--accent-cyan)', marginBottom: 6 }}>
                FEATURE 11 · DELIVERABLES ({artifacts.deliverables.deliverables?.length || 0})
              </div>
              <ul style={{ paddingLeft: 16, fontSize: 12.5, color: 'var(--text-secondary)', display: 'grid', gap: 8 }}>
                {(artifacts.deliverables.deliverables || []).map((d, idx) => (
                  <li key={`${d.title || 'deliv'}-${idx}`}>
                    <strong style={{ color: 'var(--text-primary)' }}>{d.title}</strong>
                    {d.description && (
                      <div style={{ marginTop: 2, fontSize: 12, lineHeight: 1.45, color: 'var(--text-secondary)' }}>
                        {d.description}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hasClarifications && (
            <div className="pane" style={{ padding: 14 }}>
              <div className="mono-meta" style={{ color: 'var(--accent-cyan)', marginBottom: 6 }}>
                FEATURE 12 · CLARIFICATIONS ({artifacts.clarifications.questions?.length || 0})
              </div>
              <ul style={{ paddingLeft: 16, fontSize: 12.5, color: 'var(--text-secondary)', display: 'grid', gap: 8 }}>
                {(artifacts.clarifications.questions || []).map((q, idx) => (
                  <li key={`${q.related_issue || 'q'}-${idx}`}>
                    <strong style={{ color: 'var(--text-primary)' }}>[{q.priority}]</strong> {q.question}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hasReport && (
            <div className="pane" style={{ padding: 14, gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="mono-meta" style={{ color: 'var(--status-success)' }}>
                  FEATURE 13 · COPY-READY PROJECT REPORT
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onCopy && onCopy(artifacts.copy_ready_report, 'Copy-ready project report copied')}
                >
                  <Copy size={12} /> Copy Report
                </button>
              </div>
              <pre
                style={{
                  maxHeight: 280,
                  overflowY: 'auto',
                  padding: 12,
                  background: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11.5,
                  lineHeight: 1.55,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {artifacts.copy_ready_report}
              </pre>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
