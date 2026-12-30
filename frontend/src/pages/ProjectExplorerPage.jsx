import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Edit3, FolderKanban, PlusCircle, Search, Trash2, LayoutGrid, List, X } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import DeleteProjectDialog from '../components/ui/DeleteProjectDialog';
import { EmptyState, formatShortDate } from '../components/ui';
import { useApp } from '../context/AppContext';

export default function ProjectExplorerPage() {
  const { projects, renameProject, duplicateProject, deleteProject } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updated');
  const [viewMode, setViewMode] = useState('grid');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const filtered = useMemo(() => {
    const list = projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        return p.name.toLowerCase().includes(s) || p.category.toLowerCase().includes(s);
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'clarity') return b.clarityScore - a.clarityScore;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
  }, [projects, search, statusFilter, sortBy]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteProject(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || 'Unable to delete this project.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow" style={{ color: 'var(--accent-primary)' }}>Project Explorer</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>All Projects</h1>
          <p className="page-subtitle">Browse, filter, rename, or permanently delete projects you own.</p>
        </div>
        <Link
          to="/app/projects/new"
          className="btn btn-primary"
          style={{
            background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
            borderColor: 'var(--accent-primary)',
            color: '#f8fafc',
          }}
        >
          <PlusCircle size={15} /> Create Project
        </Link>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', minWidth: 220 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 36, paddingTop: 8, paddingBottom: 8 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects…"
            />
          </div>
          <select className="select" style={{ width: 'auto', padding: '8px 12px', fontSize: 13 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Status</option>
            <option value="analyzed">Analyzed</option>
            <option value="draft">Draft</option>
          </select>
          <select className="select" style={{ width: 'auto', padding: '8px 12px', fontSize: 13 }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="updated">Sort: Last updated</option>
            <option value="clarity">Sort: Clarity score</option>
            <option value="name">Sort: Name</option>
          </select>
        </div>

        <div style={{ display: 'inline-flex', border: '1px solid var(--border-default)', borderRadius: 8, overflow: 'hidden' }}>
          <button type="button" className={`btn btn-sm ${viewMode === 'grid' ? 'btn-primary' : 'btn-ghost'}`} style={{ borderRadius: 0 }} onClick={() => setViewMode('grid')} aria-label="Grid view">
            <LayoutGrid size={14} />
          </button>
          <button type="button" className={`btn btn-sm ${viewMode === 'list' ? 'btn-primary' : 'btn-ghost'}`} style={{ borderRadius: 0 }} onClick={() => setViewMode('list')} aria-label="Table view">
            <List size={14} />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description="Create a new project or relax your search filters."
          action={<Link to="/app/projects/new" className="btn btn-primary btn-sm">New Project</Link>}
        />
      ) : viewMode === 'grid' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 18 }}>
          {filtered.map((p) => (
            <article key={p.id} className="surface-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <span className="badge badge-confirmed">{p.category}</span>
                  <h2 style={{ fontSize: 17, fontWeight: 700, marginTop: 10 }}>{p.name}</h2>
                </div>
                <span className={`badge badge-${p.status === 'analyzed' ? 'success' : 'draft'}`}>{p.status}</span>
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', flex: 1 }}>
                {p.description || 'No summary added yet.'}
              </p>
              <div className="mono-meta">
                Clarity: <strong style={{ color: 'var(--text-primary)' }}>{p.clarityScore}/100</strong> · Updated {formatShortDate(p.updatedAt)}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                <Link to={`/app/projects/${p.id}`} className="btn btn-primary btn-sm">
                  Open <ArrowRight size={13} />
                </Link>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => duplicateProject(p.id)}
                    aria-label="Duplicate project"
                    title="Duplicate project"
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => { setRenameTarget(p); setRenameValue(p.name); }}
                    aria-label="Rename project"
                    title="Rename project"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => { setDeleteError(''); setDeleteTarget(p); }}
                    aria-label="Delete project"
                    title="Permanently delete project"
                  >
                    <Trash2 size={14} style={{ color: 'var(--status-missing)' }} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="surface-panel" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                <th style={{ padding: '12px 16px' }}>PROJECT</th>
                <th style={{ padding: '12px 16px' }}>CATEGORY</th>
                <th style={{ padding: '12px 16px' }}>STATUS</th>
                <th style={{ padding: '12px 16px' }}>CLARITY</th>
                <th style={{ padding: '12px 16px' }}>UPDATED</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '14px 16px', fontWeight: 600 }}>
                    <Link to={`/app/projects/${p.id}`}>{p.name}</Link>
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>{p.category}</td>
                  <td style={{ padding: '14px 16px' }}><span className={`badge badge-${p.status === 'analyzed' ? 'success' : 'draft'}`}>{p.status}</span></td>
                  <td style={{ padding: '14px 16px', fontFamily: 'var(--font-mono)' }}>{p.clarityScore}/100</td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-muted)' }}>{formatShortDate(p.updatedAt)}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <button type="button" className="btn-icon" onClick={() => duplicateProject(p.id)} aria-label="Duplicate"><Copy size={13} /></button>
                      <button type="button" className="btn-icon" onClick={() => { setRenameTarget(p); setRenameValue(p.name); }} aria-label="Rename"><Edit3 size={13} /></button>
                      <button type="button" className="btn-icon" onClick={() => { setDeleteError(''); setDeleteTarget(p); }} aria-label="Delete"><Trash2 size={13} style={{ color: 'var(--status-missing)' }} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="modal-backdrop" onClick={() => setRenameTarget(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Rename project">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700 }}>Rename Project</h3>
              <button type="button" className="btn-icon" onClick={() => setRenameTarget(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <input className="input" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setRenameTarget(null)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  renameProject(renameTarget.id, renameValue);
                  setRenameTarget(null);
                }}
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteProjectDialog
        open={Boolean(deleteTarget)}
        projectName={deleteTarget?.name || ''}
        isBackendProject={Boolean(deleteTarget?.remoteProjectId)}
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
