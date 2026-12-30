import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  FileText,
  FolderKanban,
  HelpCircle,
  ListChecks,
  Map,
  ShieldAlert,
  Sparkles,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import DeleteProjectDialog from '../components/ui/DeleteProjectDialog';
import { EmptyState, RingGauge, formatShortDate } from '../components/ui';
import { useApp } from '../context/AppContext';

export default function ProjectWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { projects, history, deleteProject } = useApp();
  const project = projects.find((p) => p.id === id);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  if (!project) {
    return (
      <AppShell>
        <EmptyState
          icon={FolderKanban}
          title="Project not found"
          description="Return to Project Explorer to pick an active workspace."
          action={<Link to="/app/projects" className="btn btn-primary btn-sm">Project Explorer</Link>}
        />
      </AppShell>
    );
  }

  const confirmed = project.requirements.filter((r) => r.classification === 'confirmed').length;
  const unclear = project.requirements.filter((r) => r.classification === 'unclear').length;
  const missing = project.requirements.filter((r) => r.classification === 'missing').length;
  const openQs = project.clarifications.filter((q) => q.status === 'unresolved');
  const projectHistory = history.filter((h) => h.projectId === project.id);

  const workspaceModules = [
    { icon: FolderKanban, title: 'Project Overview', desc: 'High-level status, clarity score, and project context.', to: `/app/projects/${project.id}` },
    { icon: Sparkles, title: 'AI Analysis', desc: 'Inspect all 7 Aadhya analysis modules and statuses.', to: `/app/analysis/${project.id}` },
    { icon: ShieldAlert, title: 'Requirements', desc: `${confirmed} confirmed · ${unclear} unclear · ${missing} missing.`, to: `/app/analysis/${project.id}?section=classification` },
    { icon: Map, title: 'Development Roadmap', desc: 'Track persistent milestone tasks with checkboxes.', to: `/app/roadmap/${project.id}` },
    { icon: CheckSquare, title: 'Deliverables', desc: 'Review generated deliverable cards and requirement mappings.', to: `/app/deliverables/${project.id}` },
    { icon: HelpCircle, title: 'Clarifications', desc: 'All client clarification questions with priorities.', to: `/app/questions/${project.id}` },
    { icon: FileText, title: 'Final Report', desc: 'Full 13-section document preview with copy & PDF export.', to: `/app/report/${project.id}` },
    { icon: ListChecks, title: 'Project Brief Editor', desc: 'Edit and persist the 13-section structured specification.', to: `/app/brief/${project.id}` },
  ];

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteProject(project.id);
      setDeleteOpen(false);
      navigate('/app/projects');
    } catch (err) {
      setDeleteError(err?.message || 'Unable to permanently delete this project.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell showProjectTabs>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow" style={{ color: 'var(--accent-primary)' }}>
            Project Workspace · {project.category}
          </span>
          <h1 className="page-title" style={{ marginTop: 6 }}>{project.name}</h1>
          <p className="page-subtitle">{project.description || 'Structured intelligence hub for this client request.'}</p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to={`/app/analysis/${project.id}/run`} className="btn btn-secondary">
            <Sparkles size={14} /> Run 7-Module Analysis
          </Link>
          <Link
            to={`/app/brief/${project.id}`}
            className="btn btn-primary"
            style={{
              background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
              borderColor: 'var(--accent-primary)',
              color: '#f8fafc',
            }}
          >
            Open Project Brief <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Overview Hero Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, marginBottom: 24 }}>
        <div className="surface-panel" style={{ padding: 22, display: 'flex', alignItems: 'center', gap: 20 }}>
          <RingGauge value={project.clarityScore} size={96} stroke={8} label="Clarity" color="var(--accent-cyan)" />
          <div>
            <div className="mono-meta">Latest Status</div>
            <div style={{ fontSize: 17, fontWeight: 700, marginTop: 3 }}>
              {project.status === 'analyzed' ? `${project.riskLevel.toUpperCase()} Risk` : 'Draft Captured'}
            </div>
            <div className="mono-meta" style={{ marginTop: 4 }}>
              Updated {formatShortDate(project.updatedAt)}
            </div>
          </div>
        </div>

        <div className="surface-panel" style={{ padding: 22, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, alignItems: 'center' }}>
          <div>
            <div className="mono-meta">Confirmed</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--status-success)', marginTop: 4 }}>{confirmed}</div>
          </div>
          <div>
            <div className="mono-meta">Unclear</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--status-unclear)', marginTop: 4 }}>{unclear}</div>
          </div>
          <div>
            <div className="mono-meta">Missing</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--status-missing)', marginTop: 4 }}>{missing}</div>
          </div>
        </div>

        <div className="surface-panel" style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ fontWeight: 600 }}>Open Clarifications</span>
            <span className="mono-meta">{project.pendingClarifications || openQs.length}</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {project.hasSpec ? 'Structured specification artifacts saved.' : 'Generate artifacts inside Project Brief.'}
          </div>
          <Link to={`/app/questions/${project.id}`} className="mono-meta" style={{ color: 'var(--accent-cyan)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            View Clarifications <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      {/* Unified Workspace Navigation Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16, marginBottom: 24 }}>
        {workspaceModules.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link key={tool.title} to={tool.to} className="surface-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Icon size={19} style={{ color: 'var(--accent-cyan)' }} />
              <div style={{ fontSize: 15.5, fontWeight: 700 }}>{tool.title}</div>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', flex: 1 }}>{tool.desc}</p>
              <span className="mono-meta" style={{ color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                Open <ArrowRight size={12} />
              </span>
            </Link>
          );
        })}
      </div>

      {/* Two-Column Context */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, alignItems: 'start', marginBottom: 24 }}>
        <section className="surface-panel" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Original Client Request</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
            {project.rawClientMessage || project.description || 'No client request captured yet.'}
          </p>
        </section>

        <section className="surface-panel" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Open Questions & Activity</h2>
          {openQs.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              {openQs.slice(0, 3).map((q) => (
                <div key={q.id} className="surface-elevated" style={{ padding: 12, display: 'flex', gap: 10 }}>
                  <AlertTriangle size={15} style={{ color: 'var(--status-unclear)', flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: 13 }}>{q.question}</div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-success)', fontSize: 13, marginBottom: 16 }}>
              <CheckCircle2 size={15} /> No unresolved analysis questions.
            </div>
          )}

          <div className="mono-meta" style={{ marginBottom: 8 }}>RECENT ANALYSES ({projectHistory.length})</div>
          {projectHistory.length === 0 ? (
            <div className="mono-meta">No analysis runs recorded yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {projectHistory.slice(0, 3).map((h) => (
                <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, paddingBottom: 6, borderBottom: '1px solid var(--border-subtle)' }}>
                  <span>{formatShortDate(h.date)}</span>
                  <span className="mono-meta">{h.clarityScore}/100 · {h.riskLevel}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Danger Zone: Safe Permanent Project Deletion */}
      <section
        className="surface-panel"
        style={{
          padding: 20,
          borderColor: 'var(--status-missing-border)',
          background: 'rgba(239, 68, 68, 0.04)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <div>
          <div className="mono-meta" style={{ color: 'var(--status-missing)', fontWeight: 700 }}>
            DANGER ZONE
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            Permanently delete this project and all associated analyses, specifications, and roadmap tasks. Only the authenticated owner can delete a project.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            setDeleteError('');
            setDeleteOpen(true);
          }}
        >
          <Trash2 size={14} /> Delete Project
        </button>
      </section>

      <DeleteProjectDialog
        open={deleteOpen}
        projectName={project.name}
        isBackendProject={Boolean(project.remoteProjectId)}
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) {
            setDeleteOpen(false);
            setDeleteError('');
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
