import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, Edit3, HelpCircle, Loader2, RotateCcw, Search, X } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { EmptyState } from '../components/ui';
import { getProjectArtifactsRemote } from '../services/api';
import { useApp } from '../context/AppContext';

export default function ClarificationCenterPage() {
  const { id } = useParams();
  const { projects, toggleClarificationStatus, updateClarificationText, copyText } = useApp();
  const project = projects.find((p) => String(p.id) === String(id)) || projects[0];
  const remoteProjectId = project?.remoteProjectId ?? null;

  const [remoteQuestions, setRemoteQuestions] = useState([]);
  const [loadingRemote, setLoadingRemote] = useState(false);

  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    if (!remoteProjectId) {
      setRemoteQuestions([]);
      return undefined;
    }
    const controller = new AbortController();
    setLoadingRemote(true);
    getProjectArtifactsRemote(remoteProjectId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const qs = data?.clarifications?.questions;
        if (Array.isArray(qs) && qs.length > 0) {
          setRemoteQuestions(
            qs.map((q, idx) => ({
              id: `art-q-${idx + 1}`,
              category: q.related_issue || 'Clarification',
              priority: String(q.priority || 'medium').toLowerCase(),
              status: 'unresolved',
              question: q.question || '',
              reason: q.reason || '',
              suggestedFormat: 'Client written confirmation',
              isFromArtifact: true,
            }))
          );
        } else {
          setRemoteQuestions([]);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setRemoteQuestions([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRemote(false);
      });
    return () => controller.abort();
  }, [remoteProjectId]);

  const allQuestions = useMemo(() => {
    if (remoteQuestions.length > 0) return remoteQuestions;
    return project?.clarifications || [];
  }, [remoteQuestions, project]);

  const filtered = useMemo(() => {
    return allQuestions.filter((q) => {
      if (statusFilter !== 'all' && q.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && q.priority !== priorityFilter) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        return (
          q.question.toLowerCase().includes(s) ||
          q.category.toLowerCase().includes(s) ||
          q.reason.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [allQuestions, statusFilter, priorityFilter, search]);

  if (!project) {
    return (
      <AppShell>
        <EmptyState
          icon={HelpCircle}
          title="No project selected"
          description="Create a project to manage client clarification questions."
          action={<Link to="/app/projects/new" className="btn btn-primary">New Project</Link>}
        />
      </AppShell>
    );
  }

  const total = allQuestions.length;
  const resolved = allQuestions.filter((q) => q.status === 'resolved').length;
  const progressPct = total ? Math.round((resolved / total) * 100) : 0;

  const copyAll = () => {
    const text = allQuestions
      .map((q, i) => `${i + 1}. [${q.priority.toUpperCase()} · ${q.category}] ${q.question}\n   Format: ${q.suggestedFormat}`)
      .join('\n\n');
    copyText(text, 'All clarification questions copied');
  };

  return (
    <AppShell showProjectTabs>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow">Client Clarification Center</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>{project.name}</h1>
          <p className="page-subtitle">
            Turn open ambiguities into concise, respectful questions ready to send to your client.
          </p>
        </div>

        <button type="button" className="btn btn-primary btn-sm" onClick={copyAll} disabled={total === 0}>
          <Copy size={14} /> Copy All Questions
        </button>
      </div>

      {loadingRemote && (
        <div className="surface-panel" style={{ padding: 14, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Loader2 size={15} className="is-spinning" />
          <span>Loading persisted clarification questions…</span>
        </div>
      )}

      {/* Resolution Progress */}
      <div className="surface-panel" style={{ padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>Clarification Progress</span>
          <span className="mono-meta">{resolved}/{total} resolved ({progressPct}%)</span>
        </div>
        <div style={{ height: 8, borderRadius: 99, background: 'var(--bg-input)', overflow: 'hidden' }}>
          <div style={{ width: `${progressPct}%`, height: '100%', background: 'var(--status-success)', transition: 'width 0.35s ease' }} />
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="select" style={{ width: 'auto', padding: '7px 12px', fontSize: 13 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="unresolved">Unresolved</option>
            <option value="resolved">Resolved</option>
          </select>
          <select className="select" style={{ width: 'auto', padding: '7px 12px', fontSize: 13 }} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>
        </div>

        <div style={{ position: 'relative', minWidth: 220, flex: '1 1 220px', maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: 36, paddingTop: 8, paddingBottom: 8 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions…"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={HelpCircle}
          title="No clarification questions found"
          description="Try clearing your filters or run demo analysis to generate questions."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((q) => {
            const isEditing = editingId === q.id;
            return (
              <article
                key={q.id}
                className="surface-panel"
                style={{
                  padding: 20,
                  opacity: q.status === 'resolved' ? 0.78 : 1,
                  borderLeft: `3px solid ${q.status === 'resolved' ? 'var(--status-success)' : q.priority === 'high' ? 'var(--status-missing)' : 'var(--status-unclear)'}`,
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <span className={`badge badge-${q.status}`}>{q.status}</span>
                    <span className={`badge badge-${q.priority}`}>{q.priority}</span>
                    <span className="badge">{q.category}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => copyText(q.question, 'Question copied')}
                    >
                      <Copy size={12} /> Copy
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setEditingId(q.id);
                        setEditValue(q.question);
                      }}
                    >
                      <Edit3 size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${q.status === 'resolved' ? 'btn-secondary' : 'btn-primary'}`}
                      onClick={() => {
                        if (q.isFromArtifact) {
                          setRemoteQuestions((prev) =>
                            prev.map((item) =>
                              item.id === q.id
                                ? { ...item, status: item.status === 'resolved' ? 'unresolved' : 'resolved' }
                                : item
                            )
                          );
                        } else {
                          toggleClarificationStatus(project.id, q.id);
                        }
                      }}
                    >
                      {q.status === 'resolved' ? (
                        <><RotateCcw size={12} /> Reopen</>
                      ) : (
                        <><Check size={12} /> Mark Resolved</>
                      )}
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <textarea
                      className="textarea"
                      style={{ minHeight: 74 }}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          if (editValue.trim()) {
                            if (q.isFromArtifact) {
                              setRemoteQuestions((prev) =>
                                prev.map((item) => (item.id === q.id ? { ...item, question: editValue.trim() } : item))
                              );
                            } else {
                              updateClarificationText(project.id, q.id, editValue.trim());
                            }
                          }
                          setEditingId(null);
                        }}
                      >
                        Save Question
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>
                        <X size={13} /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <h3 style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.45, textDecoration: q.status === 'resolved' ? 'line-through' : 'none' }}>
                    {q.question}
                  </h3>
                )}

                <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  <div>
                    <span className="mono-meta">WHY IT MATTERS</span>
                    <div style={{ marginTop: 2 }}>{q.reason}</div>
                  </div>
                  <div>
                    <span className="mono-meta">SUGGESTED ANSWER FORMAT</span>
                    <div style={{ marginTop: 2 }}>{q.suggestedFormat}</div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
