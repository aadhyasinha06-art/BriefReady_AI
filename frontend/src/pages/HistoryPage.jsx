import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GitCompare, History, Search, Trash2 } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { ConfirmDialog, EmptyState, formatShortDate } from '../components/ui';
import { useApp } from '../context/AppContext';

export default function HistoryPage() {
  const { history, deleteHistoryRecord } = useApp();
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('all');
  const [compareIds, setCompareIds] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filtered = useMemo(() => {
    return history.filter((h) => {
      if (riskFilter !== 'all' && h.riskLevel !== riskFilter) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        return h.projectName.toLowerCase().includes(s) || (h.note || '').toLowerCase().includes(s);
      }
      return true;
    });
  }, [history, search, riskFilter]);

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]
    );
  };

  const compared = compareIds.map((cid) => history.find((h) => h.id === cid)).filter(Boolean);

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow">Analysis History</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>Previous Runs & Comparisons</h1>
          <p className="page-subtitle">
            Inspect past analysis snapshots and select any two records to compare clarity progress side by side.
          </p>
        </div>
        <span className="demo-chip">Session Snapshots</span>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
        <div style={{ position: 'relative', minWidth: 220, flex: '1 1 240px', maxWidth: 340 }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: 36, paddingTop: 8, paddingBottom: 8 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by project or note…"
          />
        </div>
        <select className="select" style={{ width: 'auto', padding: '8px 12px', fontSize: 13 }} value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
          <option value="all">All Risk Levels</option>
          <option value="low">Low Risk</option>
          <option value="medium">Medium Risk</option>
          <option value="high">High Risk</option>
        </select>
      </div>

      {/* Side-by-side comparison */}
      {compared.length === 2 && (
        <section className="surface-panel" style={{ padding: 20, marginBottom: 20, borderColor: 'var(--accent-cyan-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <GitCompare size={16} style={{ color: 'var(--accent-cyan)' }} />
              Comparing Two Snapshots
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCompareIds([])}>Clear</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            {compared.map((c) => (
              <div key={c.id} className="surface-elevated" style={{ padding: 14 }}>
                <div style={{ fontWeight: 700 }}>{c.projectName}</div>
                <div className="mono-meta" style={{ marginTop: 2 }}>{formatShortDate(c.date)}</div>
                <div style={{ marginTop: 10, fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--accent-cyan)' }}>
                  {c.clarityScore}/100
                </div>
                <div className="mono-meta" style={{ marginTop: 6 }}>
                  {c.confirmed} confirmed · {c.unclear} unclear · {c.missing} missing
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={History} title="No history records found" description="Run a demo analysis on any project to capture snapshots here." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map((h) => {
            const selected = compareIds.includes(h.id);
            return (
              <article
                key={h.id}
                className="surface-panel"
                style={{
                  padding: 18,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 14,
                  borderColor: selected ? 'var(--accent-cyan-border)' : 'var(--border-subtle)',
                }}
              >
                <div style={{ minWidth: 220, flex: '1 1 280px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong>{h.projectName}</strong>
                    <span className={`badge badge-${h.riskLevel === 'low' ? 'success' : h.riskLevel === 'high' ? 'missing' : 'unclear'}`}>
                      {h.riskLevel} risk
                    </span>
                    <span className="badge badge-completed">{h.status}</span>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{h.note}</p>
                  <div className="mono-meta" style={{ marginTop: 5 }}>
                    {formatShortDate(h.date)} · {h.confirmed} Confirmed · {h.unclear} Unclear · {h.missing} Missing
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800 }}>
                    {h.clarityScore}
                  </span>
                  <button
                    type="button"
                    className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => toggleCompare(h.id)}
                  >
                    <GitCompare size={13} /> {selected ? 'Selected' : 'Compare'}
                  </button>
                  <Link to={`/app/analysis/${h.projectId}`} className="btn btn-secondary btn-sm">
                    Open <ArrowRight size={12} />
                  </Link>
                  <button type="button" className="btn-icon" onClick={() => setDeleteTarget(h)} aria-label="Delete record">
                    <Trash2 size={14} style={{ color: 'var(--status-missing)' }} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete history record?"
        message={`Remove the analysis snapshot for "${deleteTarget?.projectName}"?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          deleteHistoryRecord(deleteTarget.id);
          setCompareIds((prev) => prev.filter((x) => x !== deleteTarget.id));
          setDeleteTarget(null);
        }}
      />
    </AppShell>
  );
}
