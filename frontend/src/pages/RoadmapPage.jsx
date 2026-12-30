import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Edit3,
  Loader2,
  Map,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { ConfirmDialog, EmptyState } from '../components/ui';
import {
  createRoadmapTaskRemote,
  deleteRoadmapTaskRemote,
  listRoadmapTasksRemote,
  updateRoadmapTaskRemote,
} from '../services/api';
import { useApp } from '../context/AppContext';

export default function RoadmapPage() {
  const { id } = useParams();
  const { projects, addTask, updateTask, deleteTask, pushToast } = useApp();
  const project = projects.find((p) => String(p.id) === String(id)) || projects[0];
  const remoteProjectId = project?.remoteProjectId ?? null;

  const [remoteTasks, setRemoteTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busyTaskIds, setBusyTaskIds] = useState(() => new Set());
  const [savingForm, setSavingForm] = useState(false);
  const [deletingTask, setDeletingTask] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    milestone: 'M1 · Foundation',
    priority: 'medium',
    dependencies: 'None',
  });

  // Load persisted SQLite tasks for backend projects
  useEffect(() => {
    if (!remoteProjectId) {
      setRemoteTasks([]);
      setLoading(false);
      setError('');
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');

    listRoadmapTasksRemote(remoteProjectId, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) {
          setRemoteTasks(Array.isArray(rows) ? rows : []);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setError(err?.message || 'Unable to load roadmap tasks from backend.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [remoteProjectId, attempt]);

  const tasksSource = remoteProjectId ? remoteTasks : project?.roadmap || [];

  const filtered = useMemo(() => {
    return tasksSource.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        return (
          (t.title || '').toLowerCase().includes(s) ||
          (t.milestone || '').toLowerCase().includes(s) ||
          (t.description || '').toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [tasksSource, statusFilter, search]);

  const groupedByMilestone = useMemo(() => {
    const map = {};
    filtered.forEach((task) => {
      const m = task.milestone || 'General';
      if (!map[m]) map[m] = [];
      map[m].push(task);
    });
    return Object.entries(map);
  }, [filtered]);

  if (!project) {
    return (
      <AppShell>
        <EmptyState
          icon={Map}
          title="No roadmap available"
          description="Create a project to plan milestones and tasks."
          action={<Link to="/app/projects/new" className="btn btn-primary">New Project</Link>}
        />
      </AppShell>
    );
  }

  const total = tasksSource.length;
  const completed = tasksSource.filter((t) => t.status === 'completed').length;
  const pct = total ? Math.round((completed / total) * 100) : 0;

  const setTaskBusy = (taskId, busy) => {
    setBusyTaskIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(taskId);
      else next.delete(taskId);
      return next;
    });
  };

  // Update UI ONLY after backend confirms the change (no false optimistic completion!)
  const handleUpdateTask = async (taskId, patch, successLabel) => {
    if (!remoteProjectId) {
      updateTask(project.id, taskId, patch);
      return true;
    }

    if (busyTaskIds.has(taskId)) return false;
    setTaskBusy(taskId, true);
    setError('');
    try {
      const updated = await updateRoadmapTaskRemote(remoteProjectId, taskId, patch);
      setRemoteTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      if (successLabel) pushToast(successLabel, 'success');
      return true;
    } catch (err) {
      const msg = err?.message || 'Failed to update task on backend.';
      setError(msg);
      pushToast(`Update failed: ${msg}`, 'error');
      return false;
    } finally {
      setTaskBusy(taskId, false);
    }
  };

  const openNewModal = () => {
    setEditingTask(null);
    setForm({ title: '', description: '', milestone: 'M2 · Core Features', priority: 'medium', dependencies: 'None' });
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description || '',
      milestone: task.milestone || 'M1 · Foundation',
      priority: task.priority || 'medium',
      dependencies: task.dependencies || 'None',
    });
    setModalOpen(true);
  };

  const submitForm = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || savingForm) return;

    if (!remoteProjectId) {
      if (editingTask) updateTask(project.id, editingTask.id, form);
      else addTask(project.id, form);
      setModalOpen(false);
      return;
    }

    setSavingForm(true);
    setError('');
    try {
      if (editingTask) {
        const updated = await updateRoadmapTaskRemote(remoteProjectId, editingTask.id, form);
        setRemoteTasks((prev) => prev.map((t) => (t.id === editingTask.id ? updated : t)));
        pushToast('Task updated in SQLite database.', 'success');
      } else {
        const created = await createRoadmapTaskRemote(remoteProjectId, form);
        setRemoteTasks((prev) => [...prev, created]);
        pushToast('Task saved to SQLite database.', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      const msg = err?.message || 'Failed to save task.';
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingTask) return;

    if (!remoteProjectId) {
      deleteTask(project.id, deleteTarget.id);
      setDeleteTarget(null);
      return;
    }

    setDeletingTask(true);
    setError('');
    try {
      await deleteRoadmapTaskRemote(remoteProjectId, deleteTarget.id);
      setRemoteTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      pushToast('Task permanently removed.', 'success');
      setDeleteTarget(null);
    } catch (err) {
      const msg = err?.message || 'Failed to delete task.';
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setDeletingTask(false);
    }
  };

  return (
    <AppShell showProjectTabs>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow" style={{ color: 'var(--accent-primary)' }}>
            Development Roadmap
          </span>
          <h1 className="page-title" style={{ marginTop: 6 }}>{project.name}</h1>
          <p className="page-subtitle">
            {remoteProjectId
              ? 'Milestone tasks persisted in SQLite — completion status survives browser refresh.'
              : 'Session-only demo roadmap (connect to a backend project for permanent persistence).'}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={openNewModal}
          style={{
            background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
            borderColor: 'var(--accent-primary)',
            color: '#f8fafc',
          }}
        >
          <Plus size={15} /> Add Task
        </button>
      </div>

      {/* Overall Progress */}
      <div className="surface-panel" style={{ padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>Milestone Delivery Progress</span>
          <span className="mono-meta">{completed}/{total} completed ({pct}%)</span>
        </div>
        <div style={{ height: 8, borderRadius: 99, background: 'var(--bg-input)', overflow: 'hidden' }}>
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: 'linear-gradient(90deg, var(--accent-primary), var(--accent-cyan))',
              transition: 'width 0.35s ease',
            }}
          />
        </div>
      </div>

      {loading && (
        <div className="surface-panel" style={{ padding: 14, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Loader2 size={16} className="is-spinning" />
          <span>Loading persistent roadmap tasks…</span>
        </div>
      )}

      {error && (
        <div
          className="surface-panel"
          style={{
            padding: 14,
            marginBottom: 16,
            borderColor: 'var(--status-missing-border)',
            background: 'var(--status-missing-bg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-missing)', fontSize: 13 }}>
            <AlertCircle size={16} /> {error}
          </span>
          {remoteProjectId && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAttempt((a) => a + 1)}>
              <RefreshCw size={13} /> Retry
            </button>
          )}
        </div>
      )}

      {/* Toolbar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {['all', 'pending', 'in-progress', 'completed'].map((st) => (
            <button
              key={st}
              type="button"
              className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setStatusFilter(st)}
            >
              {st === 'all' ? 'All Tasks' : st.replace('-', ' ').toUpperCase()}
            </button>
          ))}
        </div>
        <div style={{ position: 'relative', minWidth: 220, flex: '1 1 220px', maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: 36, paddingTop: 8, paddingBottom: 8 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or milestones…"
          />
        </div>
      </div>

      {!loading && groupedByMilestone.length === 0 ? (
        <EmptyState
          icon={Map}
          title="No tasks match"
          description="Add a development task or clear active filters."
          action={<button type="button" className="btn btn-primary btn-sm" onClick={openNewModal}>Add First Task</button>}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {groupedByMilestone.map(([milestone, tasks]) => (
            <section key={milestone} className="surface-panel" style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, letterSpacing: '0.1em', color: 'var(--accent-cyan)' }}>
                  {milestone.toUpperCase()}
                </h2>
                <span className="mono-meta">{tasks.length} task{tasks.length === 1 ? '' : 's'}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {tasks.map((task) => {
                  const done = task.status === 'completed';
                  const isBusy = busyTaskIds.has(task.id);
                  return (
                    <div
                      key={task.id}
                      className="surface-elevated"
                      style={{
                        padding: 14,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 12,
                        opacity: done ? 0.8 : 1,
                        borderLeft: `3px solid ${done ? 'var(--status-success)' : task.priority === 'high' ? 'var(--accent-primary)' : 'var(--accent-cyan)'}`,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: '1 1 260px', minWidth: 0 }}>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateTask(
                              task.id,
                              { status: done ? 'pending' : 'completed' },
                              done ? `Reopened "${task.title}"` : `Marked "${task.title}" completed`
                            )
                          }
                          aria-label={done ? `Mark ${task.title} pending` : `Mark ${task.title} completed`}
                          aria-pressed={done}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: done ? 'var(--status-success)' : 'var(--text-muted)',
                            marginTop: 2,
                            cursor: isBusy ? 'wait' : 'pointer',
                          }}
                        >
                          {isBusy ? (
                            <Loader2 size={18} className="is-spinning" />
                          ) : done ? (
                            <CheckCircle2 size={18} />
                          ) : (
                            <Circle size={18} />
                          )}
                        </button>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14.5, textDecoration: done ? 'line-through' : 'none' }}>
                            {task.title}
                          </div>
                          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{task.description}</p>
                          <div className="mono-meta" style={{ marginTop: 6 }}>
                            Dependencies: {task.dependencies || 'None'}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <select
                          className="select"
                          style={{ width: 'auto', padding: '4px 8px', fontSize: 11.5 }}
                          value={task.priority}
                          disabled={isBusy}
                          aria-label="Change task priority"
                          onChange={(e) => handleUpdateTask(task.id, { priority: e.target.value })}
                        >
                          <option value="high">High</option>
                          <option value="medium">Medium</option>
                          <option value="low">Low</option>
                        </select>
                        <span className={`badge ${done ? 'badge-success' : 'badge-unclear'}`}>
                          {done ? 'COMPLETED' : String(task.status || 'pending').toUpperCase()}
                        </span>
                        <button type="button" className="btn-icon" onClick={() => openEditModal(task)} aria-label="Edit task" disabled={isBusy}>
                          <Edit3 size={14} />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => setDeleteTarget(task)} aria-label="Delete task" disabled={isBusy}>
                          <Trash2 size={14} style={{ color: 'var(--status-missing)' }} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Add/Edit Task Modal */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => { if (!savingForm) setModalOpen(false); }}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={editingTask ? 'Edit task' : 'Add task'}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700 }}>{editingTask ? 'Edit Task' : 'New Roadmap Task'}</h3>
              <button type="button" className="btn-icon" onClick={() => setModalOpen(false)} disabled={savingForm} aria-label="Close"><X size={16} /></button>
            </div>
            <form onSubmit={submitForm} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label className="field-label">Task title *</label>
                <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="field">
                <label className="field-label">Description</label>
                <textarea className="textarea" style={{ minHeight: 80 }} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label className="field-label">Milestone</label>
                  <input className="input" value={form.milestone} onChange={(e) => setForm({ ...form, milestone: e.target.value })} />
                </div>
                <div className="field">
                  <label className="field-label">Priority</label>
                  <select className="select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label className="field-label">Dependencies</label>
                <input className="input" value={form.dependencies} onChange={(e) => setForm({ ...form, dependencies: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)} disabled={savingForm}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={savingForm}>
                  {savingForm && <Loader2 size={14} className="is-spinning" />}
                  {editingTask ? 'Save Changes' : 'Add Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete task?"
        message={`Remove "${deleteTarget?.title}" from the development roadmap?`}
        confirmLabel={deletingTask ? 'Deleting…' : 'Delete'}
        danger
        onCancel={() => { if (!deletingTask) setDeleteTarget(null); }}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
