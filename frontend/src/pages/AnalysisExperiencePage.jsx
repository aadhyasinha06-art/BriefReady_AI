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
  const [errorStatus, setErrorStatus] = useState(null);
  const [errorKind, setErrorKind] = useState(null);
  const [errorModule, setErrorModule] = useState(null);
  const [runToken, setRunToken] = useState(0);

  // Airtight guards: 1 logical navigation / 1 user retry = EXACTLY 1 POST /api/analyze
  // Survives React StrictMode double-mounts, hydration updates, and unrelated re-renders.
  const submittedKeyRef = useRef(null);
  const inFlightRef = useRef(false);
  const abortRef = useRef(null);
  const progressTimerRef = useRef(null);
  const projectRef = useRef(project);

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  const stopTimer = () => {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  };

  const runOnce = useCallback(
    async (requestKey) => {
      const currentProject = projectRef.current;
      if (!currentProject) return;
      if (inFlightRef.current || submittedKeyRef.current === requestKey) return;

      submittedKeyRef.current = requestKey;
      inFlightRef.current = true;
      stopTimer();

      const controller = new AbortController();
      abortRef.current = controller;

      setStatus('running');
      setErrorMsg('');
      setErrorStatus(null);
      setErrorKind(null);
      setErrorModule(null);
      setSummary(null);
      setActiveIndex(0);

      // Single monotonic visual indicator while waiting for the single live Gemini POST
      progressTimerRef.current = setInterval(() => {
        setActiveIndex((prev) => (prev < ANALYSIS_STAGES.length - 1 ? prev + 1 : prev));
      }, 950);

      try {
        const apiResponse = await analyzeRequestRemote(
          currentProject.rawClientMessage || currentProject.description,
          {
            projectName: currentProject.name,
            saveProject: true,
            signal: controller.signal,
          }
        );

        stopTimer();
        inFlightRef.current = false;
        if (controller.signal.aborted) return;

        const patch = applyRemoteAnalysis(currentProject.id, apiResponse);
        setActiveIndex(ANALYSIS_STAGES.length);
        setSummary({ apiResponse, patch });
        setStatus('done');
      } catch (err) {
        stopTimer();
        inFlightRef.current = false;
        if (controller.signal.aborted) return;

        setErrorStatus(err?.status || null);
        setErrorKind(err?.kind || null);
        setErrorModule(err?.failedModule || null);
        setErrorMsg(
          err?.message ||
            `Unable to reach BriefReady backend at ${API_BASE_URL}/api/analyze.`
        );
        setStatus('error');
      }
    },
    [applyRemoteAnalysis]
  );

  // Trigger strictly once per `${id}:${runToken}` once the project exists.
  // Using primitive `hasProject` prevents re-firing on project object/array updates.
  const hasProject = Boolean(project);
  useEffect(() => {
    if (!id || !hasProject) return;
    const requestKey = `${id}:${runToken}`;
    runOnce(requestKey);
  }, [id, hasProject, runToken, runOnce]);

  // Clean up timer on unmount only (do NOT abort during dev StrictMode simulated unmount)
  useEffect(() => {
    return () => {
      stopTimer();
    };
  }, []);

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

  const AADHYA_MODULES = [
    { id: 'm1', name: 'Requirement Classification', desc: 'Project overview, extracted details, confirmed/unclear/missing classification.' },
    { id: 'm2', name: 'Vague Phrase Detection', desc: 'Flags ambiguous terms and prepares client questions.' },
    { id: 'm3', name: 'Missing Decision Detection', desc: 'Surfaces unmade technical, scope, timeline, and budget decisions.' },
    { id: 'm4', name: 'Clarity Scoring', desc: 'Scores 5 clarity dimensions (0–20 each) into an overall score.' },
    { id: 'm5', name: 'Scope Risk Detection', desc: 'Identifies severity, impact, and mitigation actions for scope risks.' },
    { id: 'm6', name: 'Contradictions & Dependencies', desc: 'Detects conflicting statements and external blockers.' },
    { id: 'm7', name: 'Scope Boundaries', desc: 'Separates in-scope, out-of-scope, and not-yet-defined items.' },
  ];

  // Do NOT fabricate a percentage during execution — show 0/7 until verified backend response arrives
  const completedCount = status === 'done' ? AADHYA_MODULES.length : 0;

  const errorHeading = (() => {
    if (errorKind === 'connection_error') return 'Connection interrupted';
    if (errorKind === 'timeout_error') return 'Gemini request timed out';
    if (errorKind === 'rate_limited' || errorStatus === 429) return 'Gemini quota / rate limit reached';
    if (errorKind === 'config_error' || errorKind === 'auth_error' || errorKind === 'permission_error') return 'Gemini configuration issue';
    if (errorKind === 'invalid_model' || errorStatus === 404) return 'Configured Gemini model unavailable';
    return 'Analysis request failed';
  })();

  const handleCancel = () => {
    stopTimer();
    if (abortRef.current) abortRef.current.abort();
    inFlightRef.current = false;
    setStatus('cancelled');
  };

  const handleRetry = () => {
    if (inFlightRef.current) return;
    submittedKeyRef.current = null;
    setRunToken((t) => t + 1);
  };

  return (
    <AppShell>
      <div className="masthead">
        <div>
          <span className="kicker">
            <Sparkles size={13} /> Aadhya_AI_Files · 7-Module Gemini Pipeline
          </span>
          <h1 className="page-title" style={{ marginTop: 6 }}>{project.name}</h1>
          <p className="page-subtitle">
            One click executes one <code>POST {API_BASE_URL}/api/analyze</code> call running all 7 unmodified analysis modules (Classification, Vague Phrases, Missing Decisions, Clarity Score, Scope Risks, Contradictions & Dependencies, Scope Boundaries).
          </p>
        </div>
        <span className={`badge ${status === 'done' ? 'badge-success' : status === 'error' ? 'badge-missing' : 'badge-confirmed'}`}>
          {status === 'done'
            ? `GEMINI · ${summary?.apiResponse?.model}`
            : status === 'error'
              ? errorKind
                ? `${errorKind.replace('_', ' ').toUpperCase()}${errorStatus ? ` · ${errorStatus}` : ''}`
                : errorStatus
                  ? `HTTP ${errorStatus}`
                  : 'REQUEST FAILED'
              : status === 'cancelled'
                ? 'CANCELLED'
                : 'LIVE API'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 22, alignItems: 'start' }}>
        <section className="panel" style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 18 }}>
          <RingGauge
            value={status === 'done' && summary ? summary.patch.clarityScore : 0}
            size={168}
            stroke={12}
            label={status === 'done' ? 'Clarity' : `${completedCount}/7 Done`}
            color={
              status === 'error' || status === 'cancelled'
                ? 'var(--status-missing)'
                : status === 'done'
                  ? 'var(--status-success)'
                  : 'var(--accent-primary)'
            }
          />

          <div>
            <h2 style={{ fontSize: 19, fontWeight: 700 }}>
              {status === 'done'
                ? 'Gemini analysis validated'
                : status === 'error'
                  ? errorHeading
                  : status === 'cancelled'
                    ? 'Analysis cancelled'
                    : ANALYSIS_STAGES[Math.min(activeIndex, ANALYSIS_STAGES.length - 1)].title}
            </h2>
            {status === 'error' && errorModule && (
              <div className="mono-meta" style={{ marginTop: 4, color: 'var(--status-missing)' }}>
                FAILED AT: {errorModule}
              </div>
            )}
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 420 }}>
              {status === 'done'
                ? `Extracted ${summary?.apiResponse?.extracted_details?.features?.length || 0} explicit feature(s) and saved to SQLite (Project #${summary?.apiResponse?.project_id ?? '—'}).`
                : status === 'error'
                  ? errorMsg
                  : status === 'cancelled'
                    ? 'Cancelled by user. No automatic retry will run.'
                    : 'Waiting for single live Google Gemini response…'}
            </p>
          </div>

          {status === 'error' && (
            <div style={{ padding: 12, border: '1px solid var(--status-missing-border)', background: 'var(--status-missing-bg)', fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 8, textAlign: 'left', maxWidth: 420 }}>
              <AlertTriangle size={15} style={{ color: 'var(--status-missing)', flexShrink: 0, marginTop: 2 }} />
              <span>
                No mock output is substituted and automatic retries on HTTP 429 are disabled to protect your quota. Click Retry only when ready.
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span className="mono-meta">7 AADHYA ANALYSIS MODULES</span>
            <span className="mono-meta" style={{ fontSize: 9.5 }}>
              {status === 'done' ? '7/7 COMPLETED' : status === 'error' ? 'FAILED' : 'AWAITING BACKEND'}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {AADHYA_MODULES.map((mod, idx) => {
              const failedThis =
                status === 'error' &&
                errorModule &&
                errorModule.toLowerCase().includes(`${idx + 1}/7`);
              const stateLabel =
                status === 'done'
                  ? 'COMPLETED'
                  : failedThis
                    ? 'FAILED'
                    : status === 'running'
                      ? 'RUNNING'
                      : 'PENDING';
              const badgeCls =
                stateLabel === 'COMPLETED'
                  ? 'badge-success'
                  : stateLabel === 'FAILED'
                    ? 'badge-missing'
                    : stateLabel === 'RUNNING'
                      ? 'badge-confirmed'
                      : 'badge-draft';

              return (
                <div
                  key={mod.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '11px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${failedThis ? 'var(--status-missing-border)' : stateLabel === 'COMPLETED' ? 'var(--status-success-border)' : 'var(--border-subtle)'}`,
                    background: failedThis ? 'var(--status-missing-bg)' : 'var(--bg-elevated)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ marginTop: 2, flexShrink: 0 }}>
                      {stateLabel === 'COMPLETED' ? (
                        <CheckCircle2 size={16} style={{ color: 'var(--status-success)' }} />
                      ) : failedThis ? (
                        <XCircle size={16} style={{ color: 'var(--status-missing)' }} />
                      ) : status === 'running' ? (
                        <Loader2 size={16} style={{ color: 'var(--accent-cyan)', animation: 'spin 1s linear infinite' }} />
                      ) : (
                        <span style={{ display: 'inline-block', width: 16, height: 16, borderRadius: '50%', border: '1px solid var(--border-default)' }} />
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                        {String(idx + 1).padStart(2, '0')} · {mod.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {mod.desc}
                      </div>
                    </div>
                  </div>
                  <span className={`badge ${badgeCls}`}>{stateLabel}</span>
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
