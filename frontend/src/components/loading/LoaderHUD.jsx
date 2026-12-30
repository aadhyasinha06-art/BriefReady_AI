import { Volume2, VolumeX, ArrowRight, RefreshCw, AlertTriangle, Check } from 'lucide-react';
import { DIAGNOSTIC_STAGES, PHASE_META } from './genesisConfig';

const BRAND_LETTERS = 'BRIEFREADY'.split('');
const WAVE_BARS = [0.35, 0.72, 0.5, 0.95, 0.42, 0.84, 0.6, 0.3, 0.76, 0.54, 0.88, 0.44];

function getStatusBadgeText(status) {
  switch (status) {
    case 'verified':
      return 'OK';
    case 'active':
      return 'RUN';
    case 'offline':
      return 'OFF';
    case 'degraded':
      return 'WRN';
    case 'fallback':
      return '2D';
    default:
      return '···';
  }
}

export function LoaderHUD({
  phaseIndex,
  progress,
  checks,
  sessionCode,
  isReturning,
  webglInfo,
  audioEnabled,
  onToggleAudio,
  onSkip,
  logoVisible,
  logoSubtle,
  backendState,
  onRetryBackend,
  onContinueOffline,
  retrying,
  exiting,
}) {
  const phase = PHASE_META[phaseIndex] || PHASE_META[0];
  const isVoid = phaseIndex === 0;
  const showOfflineGate = backendState === 'prompt';

  return (
    <div
      className={`genesis-hud ${isVoid ? 'is-void' : ''} ${exiting ? 'is-exiting' : ''} ${
        logoVisible ? 'has-logo' : ''
      }`}
      aria-live="polite"
    >
      {/* Subtle perimeter framing reticles */}
      <span className="genesis-corner tl" aria-hidden="true" />
      <span className="genesis-corner tr" aria-hidden="true" />
      <span className="genesis-corner bl" aria-hidden="true" />
      <span className="genesis-corner br" aria-hidden="true" />

      {/* Center ultra-subtle optical reticle (fades out during brand reveal) */}
      <div className={`genesis-reticle ${phaseIndex >= 1 && phaseIndex <= 4 ? 'is-visible' : ''}`} aria-hidden="true">
        <span className="genesis-reticle-ring outer" />
        <span className="genesis-reticle-ring inner" />
        <span className="genesis-reticle-tick t" />
        <span className="genesis-reticle-tick b" />
        <span className="genesis-reticle-tick l" />
        <span className="genesis-reticle-tick r" />
      </div>

      {/* Top Bar */}
      <header className="genesis-topbar">
        <div className="genesis-meta-left">
          <div className="genesis-chip">
            <span className="genesis-dot" />
            <span>BRIEFREADY // GENESIS</span>
          </div>
          <div className="genesis-submeta">
            <span>SESSION {sessionCode}</span>
            <span className="genesis-sep">/</span>
            <span>{isReturning ? 'RETURNING CUT' : 'FIRST CONTACT'}</span>
            {webglInfo?.version && (
              <>
                <span className="genesis-sep">/</span>
                <span>{webglInfo.version}</span>
              </>
            )}
          </div>
        </div>

        <div className="genesis-controls">
          <button
            type="button"
            className={`genesis-ctrl-btn ${audioEnabled ? 'is-active' : ''}`}
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute soundscape' : 'Enable cinematic soundscape'}
            title={audioEnabled ? 'Audio ON' : 'Audio OFF (click to enable)'}
          >
            {audioEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>{audioEnabled ? 'AUDIO ON' : 'AUDIO OFF'}</span>
          </button>

          <button
            type="button"
            className="genesis-ctrl-btn skip"
            onClick={onSkip}
            aria-label="Skip intro"
          >
            <span>SKIP</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </header>

      {/* Center Brand Reveal — Phase 6+ */}
      <div className={`genesis-brand-stage ${logoVisible ? 'is-revealed' : ''} ${logoSubtle ? 'is-subtle' : ''}`}>
        <div className="genesis-brand-eyebrow">
          <span className="genesis-eyebrow-line" />
          <span>GENESIS PROTOCOL · {backendState === 'healthy' ? 'DEMO WORKSPACE READY' : backendState === 'offline' || backendState === 'prompt' ? 'LOCAL MODE' : 'INITIALIZING'}</span>
          <span className="genesis-eyebrow-line" />
        </div>

        <h1 className="genesis-wordmark" aria-label="BRIEFREADY">
          {BRAND_LETTERS.map((letter, idx) => (
            <span
              key={`${letter}-${idx}`}
              className="genesis-letter"
              style={{ '--i': idx }}
            >
              {letter}
            </span>
          ))}
          <span className="genesis-wordmark-sweep" aria-hidden="true" />
        </h1>

        <p className="genesis-tagline">THINK BEYOND. BUILD WITHOUT LIMITS.</p>

        {/* Honest offline / backend-unreachable recovery panel */}
        {showOfflineGate && (
          <div className="genesis-recovery" role="alert">
            <div className="genesis-recovery-msg">
              <AlertTriangle size={14} />
              <span>
                Backend health check unreachable at <code>127.0.0.1:8000/api/health</code>.
                You can retry or enter in local preview mode.
              </span>
            </div>
            <div className="genesis-recovery-actions">
              <button
                type="button"
                className="genesis-btn-ghost"
                onClick={onRetryBackend}
                disabled={retrying}
              >
                <RefreshCw size={13} className={retrying ? 'is-spinning' : ''} />
                <span>{retrying ? 'CHECKING…' : 'RETRY API'}</span>
              </button>
              <button
                type="button"
                className="genesis-btn-primary"
                onClick={onContinueOffline}
              >
                <span>ENTER WORKSPACE</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Diagnostics & Telemetry */}
      <footer className="genesis-bottom">
        {/* Left: Real 6-Stage System Initialization List */}
        <section className="genesis-diagnostics" aria-label="System initialization diagnostics">
          <div className="genesis-panel-title">
            <span className="genesis-scan-bar" />
            <span>SYSTEM INITIALIZATION</span>
          </div>

          <ul className="genesis-stage-list">
            {DIAGNOSTIC_STAGES.map((stage) => {
              const info = checks[stage.id] || { status: 'pending', detail: 'QUEUED' };
              return (
                <li key={stage.id} className={`genesis-stage is-${info.status}`}>
                  <span className="genesis-stage-node">
                    {info.status === 'verified' ? <Check size={9} strokeWidth={3} /> : null}
                  </span>
                  <span className="genesis-stage-idx">{stage.index}</span>
                  <span className="genesis-stage-name">
                    <span className="genesis-stage-label">{stage.label}</span>
                    <span className="genesis-stage-detail">{info.detail}</span>
                  </span>
                  <span className="genesis-stage-badge">{getStatusBadgeText(info.status)}</span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right: Minimal Telemetry & Progress */}
        <section className="genesis-telemetry">
          <div className="genesis-phase-readout">
            <span className="genesis-phase-code">{phase.code}</span>
            <span className="genesis-phase-label">{phase.label}</span>
          </div>

          <div className="genesis-wave" aria-hidden="true">
            {WAVE_BARS.map((h, i) => (
              <span
                key={i}
                style={{ '--h': h, '--d': `${(i * 0.09).toFixed(2)}s` }}
              />
            ))}
          </div>

          <div className="genesis-progress-row">
            <div className="genesis-progress-track">
              <div
                className={`genesis-progress-fill ${
                  backendState === 'offline' || backendState === 'prompt' ? 'is-amber' : ''
                }`}
                style={{ transform: `scaleX(${Math.max(0.02, progress / 100)})` }}
              />
            </div>
            <div className="genesis-pct">
              {String(progress).padStart(2, '0')}
              <span>%</span>
            </div>
          </div>

          <div className="genesis-coords">
            <span>{webglInfo?.renderer || 'RENDERER · INIT'}</span>
            <span>00.00 · 04.18 · {String(phaseIndex + 1).padStart(2, '0')}</span>
          </div>
        </section>
      </footer>

      {/* Atmospheric scanline overlay */}
      <div className="genesis-scanlines" aria-hidden="true" />
      <div className="genesis-vignette" aria-hidden="true" />
    </div>
  );
}
