import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { RingGauge } from '../components/ui';
import { ANALYSIS_STAGES } from '../data/fixtures';
import { API_BASE_URL, analyzeRequestRemote } from '../services/api';
import { useApp } from '../context/AppContext';

export default function AnalysisExperiencePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { projects, applyRemoteAnalysis } = useApp();
  const project = projects.find((p) => p.id === id);

  const [activeIndex, setActiveIndex] = useState(0);
  const [status, setStatus] = useState('running'); // running | done | error | cancelled
  const [summary, setSummary] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [runToken, setRunToken] = useState(0);
  const abortRef = useRef(null);
  const progressTimerRef = useRef(null);

  const executeLiveAnalysis = useCallback(async () => {
    if (!project) return;
    if (abortRef.current) abortRef.current.abort();
    clearInterval(progressTimerRef.current);

    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('running');
    setErrorMsg('');
    setSummary(null);
    setActiveIndex(0);

    // Gently advance visual stage indicator while awaiting the real Gemini HTTP call
    progressTimerRef.current = setInterval(() => {
      setActiveIndex((prev) => (prev < ANALYSIS_STAGES.length - 1 ? prev + 1 : prev));
    }, 900);

    try {
      const apiResponse = await analyzeRequestRemote(project.rawClientMessage || project.description, {
        projectName: project.name,
        saveProject: true,
        signal: controller.signal,
      });

      clearInterval(progressTimerRef.current);
      if (controller.signal.aborted) return;

      const patch = applyRemoteAnalysis(project.id, apiResponse);
      setActiveIndex(ANALYSIS_STAGES.length);
      setSummary({ apiResponse, patch });
      setStatus('done');
    } catch (err) {
      clearInterval(progressTimerRef.current);
      if (controller.signal.aborted) return;

      setErrorMsg(
        err?.message ||
          `Unable to reach BriefReady backend at ${API_BASE_URL}/api/analyze. Ensure FastAPI is running and backend/.env has GEMINI_API_KEY and GEMINI_MODEL.`
      );
      setStatus('error');
    }
  }, [applyRemoteAnalysis, project]);

  useEffect(() => {
    executeLiveAnalysis();
    return () => {
      clearInterval(progressTimerRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [executeLiveAnalysis, runToken]);

  if (!project) {
    return (
      <AppShell>
        <div className="empty-state">
          <h3>Project not found</h3>
          <Link to="/app/projects" className="btn btn-primary btn-sm">Back to Explorer</Link>
        </div>
      </AppShell>
    );
  }

  const pct =
    status === 'done'
      ? 100
      : Math.min(92, Math.round(((activeIndex + 1) / ANALYSIS_STAGES.length) * 90));

  const handleCancel = () => {
    clearInterval(progressTimerRef.current);
    if (abortRef.current) abortRef.current.abort();
    setStatus('cancelled');
  };

  const handleRetry = () => {
    setRunToken((t) => t + 1);
  };

  return (
    <AppShell>
      <div className="masthead">
        <div>
          <span className="kicker">
            <Sparkles size={13} /> Live Gemini AI Analysis Pipeline
          </span>
          <h1 className="page-title" style={{ marginTop: 6 }}>{project.name}</h1>
          <p className="page-subtitle">
            Sending the client request to <code>{API_BASE_URL}/api/analyze</code> for Google Gemini extraction and strict Pydantic validation.
          </p>
        </div>
        <span className={`badge ${status === 'done' ? 'badge-success' : status === 'error' ? 'badge-missing' : 'badge-confirmed'}`}>
          {status === 'done' ? `GEMINI · ${summary?.apiResponse?.model}` : status === 'error' ? 'REQUEST FAILED' : 'LIVE API'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 22, alignItems: 'start' }}>
        <section className="panel" style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 18 }}>
          <RingGauge
            value={status === 'done' && summary ? summary.patch.clarityScore : pct}
            size={168}
            stroke={12}
            label={status === 'done' ? 'Clarity' : 'Stage %'}
            color={
              status === 'error' || status === 'cancelled'
                ? 'var(--status-missing)'
                : status === 'done'
                  ? 'var(--status-success)'
                  : 'var(--accent-cyan)'
            }
          />

          <div>
            <h2 style={{ fontSize: 19, fontWeight: 700 }}>
              {status === 'done'
                ? 'Gemini analysis validated'
                : status === 'error'
                  ? 'Analysis request failed'
                  : status === 'cancelled'
                    ? 'Analysis cancelled'
                    : ANALYSIS_STAGES[Math.min(activeIndex, ANALYSIS_STAGES.length - 1)].title}
            </h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 400 }}>
              {status === 'done'
                ? `Extracted ${summary?.apiResponse?.extracted_details?.features?.length || 0} explicit feature(s) and saved to SQLite (Project #${summary?.apiResponse?.project_id ?? '—'}).`
                : status === 'error'
                  ? errorMsg
                  : status === 'cancelled'
                    ? 'Cancelled before receiving a response from FastAPI.'
                    : 'Waiting for live Google Gemini response…'}
            </p>
          </div>

          {status === 'error' && (
            <div style={{ padding: 12, border: '1px solid var(--status-missing-border)', background: 'var(--status-missing-bg)', fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 8, textAlign: 'left', maxWidth: 420 }}>
              <AlertTriangle size={15} style={{ color: 'var(--status-missing)', flexShrink: 0, marginTop: 2 }} />
              <span>
                No mock or sample output is substituted here. Verify the backend is running on <code>{API_BASE_URL}</code> and that <code>backend/.env</code> defines both <code>GEMINI_API_KEY</code> and <code>GEMINI_MODEL</code>.
              </span>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {status === 'running' && (
              <button type="button" className="btn btn-danger btn-sm" onClick={handleCancel}>
                <XCircle size={14} /> Cancel
              </button>
            )}
            {(status === 'cancelled' || status === 'error') && (
              <>
                <button type="button" className="btn btn-primary" onClick={handleRetry}>
                  <RefreshCw size={14} /> Retry Live Analysis
                </button>
                <Link to={`/app/analysis/${project.id}`} className="btn btn-secondary">
                  View Current Dossier
                </Link>
              </>
            )}
            {status === 'done' && (
              <>
                <button type="button" className="btn btn-primary" onClick={() => navigate(`/app/analysis/${project.id}`)}>
                  Open Intelligence Dashboard <ArrowRight size={15} />
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleRetry}>
                  <RefreshCw size={14} /> Re-run
                </button>
              </>
            )}
          </div>
        </section>

        <section className="panel" style={{ padding: 24 }}>
          <div className="mono-meta" style={{ marginBottom: 14 }}>PROCESSING STAGES</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {ANALYSIS_STAGES.map((stage, idx) => {
              const isDone = idx < activeIndex || status === 'done';
              const isCurrent = idx === activeIndex && status === 'running';
              return (
                <div
                  key={stage.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    padding: '11px 14px',
                    border: `1px solid ${isCurrent ? 'var(--accent-cyan-border)' : 'var(--border-subtle)'}`,
                    background: isCurrent ? 'var(--accent-cyan-soft)' : 'var(--bg-elevated)',
                    opacity: isDone || isCurrent ? 1 : 0.45,
                  }}
                >
                  <div style={{ marginTop: 2, flexShrink: 0 }}>
                    {isDone ? (
                      <CheckCircle2 size={16} style={{ color: 'var(--status-success)' }} />
                    ) : isCurrent ? (
                      <Loader2 size={16} style={{ color: 'var(--accent-cyan)', animation: 'spin 1s linear infinite' }} />
                    ) : (
                      <span style={{ display: 'inline-block', width: 16, height: 16, borderRadius: '50%', border: '1px solid var(--border-default)' }} />
                    )}
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                      {String(idx + 1).padStart(2, '0')} · {stage.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {stage.detail}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </AppShell>
  );
}
