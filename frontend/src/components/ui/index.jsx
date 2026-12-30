import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Search,
  X,
  ArrowRight,
  FolderKanban,
  LayoutDashboard,
  PlusCircle,
  Mic,
  History,
  Bell,
  Settings,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

/* ── Signature Geometric Brand Mark ────────────────────────── */
export function BrandMark({ compact = false }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect
          x="2"
          y="2"
          width="28"
          height="28"
          rx="7"
          stroke="var(--accent-cyan)"
          strokeWidth="1.6"
          fill="var(--accent-cyan-soft)"
        />
        <path
          d="M10 10.5H17.2C19.6 10.5 21 11.7 21 13.6C21 14.9 20.2 15.8 19 16.2C20.6 16.6 21.6 17.7 21.6 19.2C21.6 21.4 19.9 22.7 17.1 22.7H10V10.5Z"
          stroke="var(--text-primary)"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="22.5" cy="9.5" r="2.2" fill="var(--accent-cyan)" />
      </svg>
      {!compact && (
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 14,
            letterSpacing: '0.16em',
            color: 'var(--text-primary)',
          }}
        >
          BRIEF<span style={{ color: 'var(--accent-cyan)' }}>READY</span>
        </span>
      )}
    </span>
  );
}

/* ── SVG Ring Gauge (Genuine Data Visualization) ───────────── */
export function RingGauge({ value = 0, size = 104, stroke = 8, label, color = 'var(--accent-cyan)' }) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - clamped / 100);

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-default)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.6s var(--ease-out)' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1.05,
        }}
      >
        <span style={{ fontFamily: 'var(--font-display)', fontSize: size * 0.24, fontWeight: 800 }}>
          {clamped}
        </span>
        {label && (
          <span
            style={{
              marginTop: 2,
              fontFamily: 'var(--font-mono)',
              fontSize: 9,
              letterSpacing: '0.1em',
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
            }}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

/* ── Confirm Dialog ────────────────────────────────────────── */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onCancel}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700 }}>{title}</h3>
          <button type="button" className="btn-icon" onClick={onCancel} aria-label="Close dialog">
            <X size={16} />
          </button>
        </div>
        <p style={{ marginTop: 10, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          {message}
        </p>
        <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Toast Stack ───────────────────────────────────────────── */
export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertTriangle : Info;
        const color =
          t.type === 'success'
            ? 'var(--status-success)'
            : t.type === 'error'
              ? 'var(--status-missing)'
              : 'var(--accent-cyan)';
        return (
          <div key={t.id} className={`toast is-${t.type}`} role="status">
            <Icon size={16} style={{ color, flexShrink: 0, marginTop: 2 }} />
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', padding: 2 }}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ── Quick Command Navigation Palette (Ctrl/Cmd + K) ───────── */
export function CommandPalette() {
  const { commandOpen, setCommandOpen, projects, primaryProjectId } = useApp();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!commandOpen) setQuery('');
  }, [commandOpen]);

  const items = useMemo(() => {
    const navItems = [
      { label: 'Command Center Dashboard', path: '/app/dashboard', icon: LayoutDashboard, group: 'Pages' },
      { label: 'Project Explorer', path: '/app/projects', icon: FolderKanban, group: 'Pages' },
      { label: 'Create New Project', path: '/app/projects/new', icon: PlusCircle, group: 'Pages' },
      { label: 'Analysis History', path: '/app/history', icon: History, group: 'Pages' },
      { label: 'Voice Assistant', path: '/app/assistant', icon: Mic, group: 'Pages' },
      { label: 'Notifications', path: '/app/notifications', icon: Bell, group: 'Pages' },
      { label: 'Settings & Appearance', path: '/app/settings', icon: Settings, group: 'Pages' },
      { label: 'User Profile', path: '/app/profile', icon: ArrowRight, group: 'Pages' },
    ];
    if (primaryProjectId) {
      navItems.push(
        { label: 'Active Project Workspace', path: `/app/projects/${primaryProjectId}`, icon: ArrowRight, group: 'Active Studio' },
        { label: 'Analysis Intelligence', path: `/app/analysis/${primaryProjectId}`, icon: ArrowRight, group: 'Active Studio' },
        { label: 'Brief Studio', path: `/app/brief/${primaryProjectId}`, icon: ArrowRight, group: 'Active Studio' },
        { label: 'Clarification Center', path: `/app/questions/${primaryProjectId}`, icon: ArrowRight, group: 'Active Studio' },
        { label: 'Development Roadmap', path: `/app/roadmap/${primaryProjectId}`, icon: ArrowRight, group: 'Active Studio' }
      );
    }
    const projectItems = projects.map((p) => ({
      label: `Open Workspace: ${p.name}`,
      path: `/app/projects/${p.id}`,
      icon: FolderKanban,
      group: 'Projects',
    }));
    const all = [...navItems, ...projectItems];
    if (!query.trim()) return all;
    const q = query.toLowerCase();
    return all.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q));
  }, [projects, primaryProjectId, query]);

  if (!commandOpen) return null;

  const go = (path) => {
    setCommandOpen(false);
    navigate(path);
  };

  return (
    <div className="modal-backdrop" onClick={() => setCommandOpen(false)}>
      <div
        className="modal-panel"
        style={{ padding: 0, width: 'min(580px, 100%)', overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Quick command navigation"
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '14px 18px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={16} style={{ color: 'var(--text-muted)' }} />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, workspace, or project…"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: 14,
              color: 'var(--text-primary)',
            }}
          />
          <kbd
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              padding: '2px 6px',
              borderRadius: 4,
              border: '1px solid var(--border-default)',
              color: 'var(--text-muted)',
            }}
          >
            ESC
          </kbd>
        </div>

        <div style={{ maxHeight: 360, overflowY: 'auto', padding: 8 }}>
          {items.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No matching pages or projects found.
            </div>
          ) : (
            items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={`${item.group}-${item.label}`}
                  type="button"
                  onClick={() => go(item.path)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-primary)',
                    fontSize: 13.5,
                    textAlign: 'left',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Icon size={15} style={{ color: 'var(--accent-cyan)' }} />
                    <span>{item.label}</span>
                  </span>
                  <span className="mono-meta" style={{ fontSize: 10 }}>{item.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Shared Empty State ────────────────────────────────────── */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-state-icon">
          <Icon size={22} />
        </div>
      )}
      <h3 style={{ fontSize: 17, fontWeight: 600 }}>{title}</h3>
      <p style={{ maxWidth: 420, fontSize: 13.5, color: 'var(--text-secondary)' }}>{description}</p>
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

export function formatShortDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
