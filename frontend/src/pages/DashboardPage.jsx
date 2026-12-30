import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  FolderKanban,
  HelpCircle,
  Loader2,
  PlusSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { EmptyState, formatShortDate } from '../components/ui';
import { getDashboardStatsRemote } from '../services/api';
import { useApp } from '../context/AppContext';

export default function DashboardPage() {
  const { user, projects, projectsHydrated, history } = useApp();
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatsLoading(true);
    setStatsError('');

    getDashboardStatsRemote(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && data) {
          setStats(data);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setStatsError(err?.message || 'Unable to load live statistics from backend.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatsLoading(false);
      });

    return () => controller.abort();
  }, [attempt, projects.length, user.id]);

  const backendProjects = projects.filter((p) => Boolean(p.remoteProjectId));
  const recentProjects = (backendProjects.length ? backendProjects : projects).slice(0, 8);
  const recentActivity = history.slice(0, 6);

  const statCards = [
    {
      label: 'Total Projects',
      value: stats?.total_projects ?? '—',
      sub: 'Persisted in SQLite',
      icon: FolderKanban,
      accent: 'var(--accent-primary)',
    },
    {
      label: 'Projects Analyzed',
      value: stats?.projects_analyzed ?? '—',
      sub: '7-module Aadhya engine',
      icon: Sparkles,
      accent: 'var(--accent-cyan)',
    },
    {
      label: 'Completed Specifications',
      value: stats?.completed_specifications ?? '—',
      sub: 'Saved briefs / reports',
      icon: FileCheck2,
      accent: 'var(--status-success)',
    },
    {
      label: 'Pending Clarifications',
      value: stats?.pending_clarifications ?? '—',
      sub: 'Open client questions',
      icon: HelpCircle,
      accent: 'var(--status-unclear)',
    },
  ];

  return (
    <AppShell>
      {/* Hero Masthead */}
      <div
        className="panel"
        style={{
          padding: 'clamp(22px, 3vw, 32px)',
          marginBottom: 22,
          background:
            'radial-gradient(circle at 92% 18%, rgba(139,92,246,0.22), transparent 45%), radial-gradient(circle at 12% 85%, rgba(34,211,238,0.12), transparent 45%), var(--bg-surface)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 18,
        }}
      >
        <div>
          <span className="kicker" style={{ color: 'var(--accent-primary)' }}>
            BriefReady 2.0 · AI Command Center
          </span>
          <h1 className="page-title" style={{ marginTop: 8 }}>
            Welcome back, {(user.name || 'Builder').split(' ')[0]}
          </h1>
          <p className="page-subtitle">
            Live telemetry from your FastAPI backend and SQLite database — real project counts, specifications, and open clarifications.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/app/projects" className="btn btn-secondary">
            <FolderKanban size={15} /> Browse Projects
          </Link>
          <Link
            to="/app/projects/new"
            className="btn btn-primary"
            style={{
              background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
              borderColor: 'var(--accent-primary)',
              color: '#f8fafc',
            }}
          >
            <PlusSquare size={15} /> Create New Project
          </Link>
        </div>
      </div>

      {/* Stats Error Banner */}
      {statsError && (
        <div
          className="panel"
          style={{
            padding: '12px 16px',
            marginBottom: 18,
            borderColor: 'var(--status-missing-border)',
            background: 'var(--status-missing-bg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: 13,
          }}
        >
          <span>{statsError}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAttempt((a) => a + 1)}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* Real Backend KPI Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="panel"
              style={{
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                transition: 'border-color 0.2s ease, transform 0.2s ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mono-meta" style={{ fontSize: 10.5 }}>{card.label.toUpperCase()}</span>
                <span
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: card.accent,
                  }}
                >
                  <Icon size={16} />
                </span>
              </div>
              <div className="num-display" style={{ fontSize: 34, color: card.accent, lineHeight: 1.05 }}>
                {statsLoading && !stats ? <Loader2 size={22} className="is-spinning" /> : card.value}
              </div>
              <span className="mono-meta" style={{ fontSize: 11 }}>{card.sub}</span>
            </div>
          );
        })}
      </div>

      {/* Main Content Split: Recent Projects + Recent Activity */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        <section className="panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span className="kicker">Recent Projects</span>
            <Link to="/app/projects" className="mono-meta" style={{ color: 'var(--accent-cyan)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              VIEW ALL <ArrowUpRight size={12} />
            </Link>
          </div>

          {!projectsHydrated && !recentProjects.length ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 18 }}>
              <Loader2 size={16} className="is-spinning" />
              <span className="mono-meta">Loading projects from backend…</span>
            </div>
          ) : recentProjects.length === 0 ? (
            <EmptyState
              icon={PlusSquare}
              title="No projects yet"
              description="Create your first project to start analyzing client requirements."
              action={<Link to="/app/projects/new" className="btn btn-primary btn-sm">Create New Project</Link>}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentProjects.map((p) => (
                <Link
                  key={p.id}
                  to={`/app/projects/${p.id}`}
                  className="pane"
                  style={{
                    padding: '13px 15px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    transition: 'border-color 0.16s ease, background 0.16s ease',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name}
                    </div>
                    <div className="mono-meta" style={{ fontSize: 10.5, marginTop: 2 }}>
                      {p.category} · {formatShortDate(p.updatedAt)}
                      {p.hasSpec && ' · Spec Ready'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span className={`badge ${p.status === 'analyzed' ? 'badge-success' : 'badge-draft'}`}>
                      {p.status}
                    </span>
                    <ArrowUpRight size={14} style={{ color: 'var(--text-muted)' }} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span className="kicker">Recent Activity</span>
            <Link to="/app/history" className="mono-meta" style={{ color: 'var(--accent-cyan)' }}>HISTORY</Link>
          </div>

          {recentActivity.length === 0 ? (
            <div className="mono-meta" style={{ padding: '16px 0' }}>
              No recent analysis runs recorded.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentActivity.map((h) => (
                <Link
                  key={h.id}
                  to={h.projectId ? `/app/analysis/${h.projectId}` : '/app/history'}
                  className="pane"
                  style={{
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 11,
                  }}
                >
                  {h.status === 'completed' ? (
                    <CheckCircle2 size={15} style={{ color: 'var(--status-success)', marginTop: 2, flexShrink: 0 }} />
                  ) : (
                    <Clock size={15} style={{ color: 'var(--accent-cyan)', marginTop: 2, flexShrink: 0 }} />
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{h.projectName}</div>
                    <div className="mono-meta" style={{ fontSize: 10.5, marginTop: 2 }}>
                      Clarity {h.clarityScore}/100 · {formatShortDate(h.date)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
