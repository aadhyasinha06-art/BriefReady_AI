import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Search, Trash2, ArrowRight } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { EmptyState } from '../components/ui';
import { useApp } from '../context/AppContext';

export default function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead, clearNotifications } = useApp();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'unread' && n.read) return false;
      if (filter !== 'all' && filter !== 'unread' && n.type !== filter) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        return n.title.toLowerCase().includes(s) || (n.body || '').toLowerCase().includes(s);
      }
      return true;
    });
  }, [notifications, filter, search]);

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow">Notification Center</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>Updates & Alerts</h1>
          <p className="page-subtitle">Track simulated analysis completions, clarification queues, and workspace events.</p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={markAllNotificationsRead} disabled={!notifications.length}>
            <CheckCheck size={14} /> Mark All Read
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearNotifications} disabled={!notifications.length}>
            <Trash2 size={14} /> Clear All
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {['all', 'unread', 'analysis', 'clarification', 'project', 'success'].map((f) => (
            <button
              key={f}
              type="button"
              className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilter(f)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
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
            placeholder="Search notifications…"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="No notifications match this filter right now."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map((n) => (
            <article
              key={n.id}
              className="surface-panel"
              style={{
                padding: 18,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                borderLeft: n.read ? '1px solid var(--border-subtle)' : '3px solid var(--accent-cyan)',
              }}
            >
              <div style={{ flex: '1 1 260px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  {!n.read && <span className="badge badge-confirmed">New</span>}
                  <span className="badge">{n.type}</span>
                  <span className="mono-meta">{n.time}</span>
                </div>
                <h3 style={{ fontSize: 15, fontWeight: 600 }}>{n.title}</h3>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 2 }}>{n.body}</p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {!n.read && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => markNotificationRead(n.id)}>
                    Mark read
                  </button>
                )}
                {n.route && (
                  <Link to={n.route} onClick={() => markNotificationRead(n.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent-cyan)' }}>
                    View <ArrowRight size={12} />
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
