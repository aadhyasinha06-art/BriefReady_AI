import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, CheckSquare, FileText, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { EmptyState } from '../components/ui';
import { getProjectArtifactsRemote } from '../services/api';
import { useApp } from '../context/AppContext';

export default function DeliverablesPage() {
  const { id } = useParams();
  const { projects } = useApp();
  const project = projects.find((p) => String(p.id) === String(id)) || projects[0];
  const remoteProjectId = project?.remoteProjectId ?? null;

  const [deliverables, setDeliverables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!remoteProjectId) {
      setDeliverables([]);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getProjectArtifactsRemote(remoteProjectId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setDeliverables(data?.deliverables?.deliverables || []);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setError(err?.message || 'Unable to load deliverables from backend.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [remoteProjectId, attempt]);

  if (!project) {
    return (
      <AppShell>
        <EmptyState
          icon={CheckSquare}
          title="No project selected"
          description="Select a project to inspect generated deliverables."
          action={<Link to="/app/projects" className="btn btn-primary btn-sm">Projects</Link>}
        />
      </AppShell>
    );
  }

  return (
    <AppShell showProjectTabs>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow" style={{ color: 'var(--accent-primary)' }}>Deliverables</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>{project.name}</h1>
          <p className="page-subtitle">
            Concrete project deliverables mapped directly to confirmed client requirements.
          </p>
        </div>

        <Link to={`/app/brief/${project.id}`} className="btn btn-secondary btn-sm">
          <FileText size={14} /> Open Brief Studio
        </Link>
      </div>

      {loading && (
        <div className="surface-panel" style={{ padding: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Loader2 size={16} className="is-spinning" />
          <span>Loading deliverables from backend…</span>
        </div>
      )}

      {error && (
        <div className="surface-panel" style={{ padding: 16, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-missing)' }}>
            <AlertCircle size={16} /> {error}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAttempt((a) => a + 1)}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {!loading && !error && deliverables.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No deliverables generated yet"
          description="Open Project Brief to generate deliverables from the AI Project Brief."
          action={<Link to={`/app/brief/${project.id}`} className="btn btn-primary btn-sm">Go to Project Brief</Link>}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {deliverables.map((d, idx) => (
            <article key={`${d.title}-${idx}`} className="surface-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <span className="mono-meta" style={{ color: 'var(--accent-cyan)' }}>
                  DELIVERABLE {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="badge badge-confirmed">Planned</span>
              </div>

              <h2 style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.3 }}>{d.title}</h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6, flex: 1 }}>
                {d.description || 'No description provided.'}
              </p>

              <div className="pane" style={{ padding: 12, fontSize: 12.5 }}>
                <div className="mono-meta" style={{ fontSize: 10, marginBottom: 4 }}>RELATED REQUIREMENT</div>
                <div style={{ color: 'var(--text-primary)' }}>{d.related_requirement || 'Not mapped'}</div>
                {d.evidence && (
                  <div className="mono-meta" style={{ marginTop: 6, fontSize: 11 }}>
                    Evidence: “{d.evidence}”
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
