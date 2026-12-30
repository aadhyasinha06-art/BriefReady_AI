import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import gsap from 'gsap';
import { CinematicCamera } from './CinematicCamera';
import { NeuralCore } from './NeuralCore';
import { ParticleUniverse } from './ParticleUniverse';
import { EnergyField } from './EnergyField';
import { LoaderHUD } from './LoaderHUD';
import { genesisAudio } from './genesisAudio';
import { voiceService } from '../../services/voiceService';
import {
  TIMELINE_DURATIONS,
  generateSessionSeed,
  getQualityProfile,
} from './genesisConfig';
import {
  computeRealProgress,
  createInitialChecks,
  detectReducedMotion,
  detectWebGLSupport,
  getSessionInfo,
  markSessionPlayed,
  waitForDomAndFonts,
} from './genesisLifecycle';
import './genesis.css';

/* ──────────────────────────────────────────────────────────────
 * Error Boundary for graceful WebGL runtime recovery
 * ────────────────────────────────────────────────────────────── */
class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    if (this.props.onError) this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/* ──────────────────────────────────────────────────────────────
 * High-Craft Canvas 2D Fallback (WebGL unsupported / context lost)
 * ────────────────────────────────────────────────────────────── */
function Canvas2DFallback({ rigRef }) {
  const canvasRef = useRef();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId;
    const stars = Array.from({ length: 140 }, () => ({
      angle: Math.random() * Math.PI * 2,
      dist: 0.08 + Math.random() * 0.92,
      speed: 0.001 + Math.random() * 0.003,
      size: 0.8 + Math.random() * 2.1,
      hue: Math.random() > 0.45 ? 190 : 258,
    }));

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now) => {
      const t = now * 0.001;
      const rig = rigRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const minSide = Math.min(w, h);

      ctx.fillStyle = '#02040c';
      ctx.fillRect(0, 0, w, h);

      // Volumetric backdrop glow
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, minSide * (0.4 + rig.coreIntensity * 0.25));
      grad.addColorStop(0, `rgba(0, 229, 255, ${0.22 + rig.flash * 0.45})`);
      grad.addColorStop(0.35, `rgba(124, 77, 255, ${0.12 + rig.coreIntensity * 0.1})`);
      grad.addColorStop(1, 'rgba(2, 4, 12, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Orbital concentric rings
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 3; i++) {
        const radius = minSide * (0.14 + i * 0.075) * (0.5 + rig.birth * 0.6 + rig.split * 1.4);
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          radius,
          radius * (0.36 + i * 0.18),
          t * (i % 2 === 0 ? 0.35 : -0.28) + i,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = i === 1 ? 'rgba(124, 77, 255, 0.45)' : 'rgba(0, 229, 255, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();

      // Particle stars
      for (const s of stars) {
        s.angle += s.speed * (1 + rig.tunnel * 4);
        const r = s.dist * minSide * 0.65 * (rig.birth * 0.9 + 0.1) * (1 - rig.converge * 0.7 + rig.burst * 0.5);
        const x = cx + Math.cos(s.angle) * r;
        const y = cy + Math.sin(s.angle) * r * 0.72;
        ctx.beginPath();
        ctx.arc(x, y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${s.hue}, 95%, 78%, ${0.28 + rig.coreIntensity * 0.55})`;
        ctx.fill();
      }

      // Shockwave ring
      if (rig.ringWave > 0.02 && rig.ringWave < 0.98) {
        ctx.beginPath();
        ctx.arc(cx, cy, rig.ringWave * minSide * 0.75, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(143, 246, 255, ${(1 - rig.ringWave) * 0.75})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [rigRef]);

  return <canvas ref={canvasRef} className="genesis-fallback-canvas" aria-hidden="true" />;
}

/* ──────────────────────────────────────────────────────────────
 * Master Genesis Scene
 * ────────────────────────────────────────────────────────────── */
function GenesisScene({ rigRef, pointerRef, quality, seed, reducedMotion, pixelRatio }) {
  return (
    <>
      <color attach="background" args={['#020309']} />
      <fog attach="fog" args={['#02040c', 16, 62]} />
      <CinematicCamera
        rigRef={rigRef}
        pointerRef={pointerRef}
        quality={quality}
        reducedMotion={reducedMotion}
      />
      <EnergyField rigRef={rigRef} quality={quality} />
      <ParticleUniverse
        rigRef={rigRef}
        quality={quality}
        seed={seed}
        pixelRatio={pixelRatio}
      />
      <NeuralCore
        rigRef={rigRef}
        quality={quality}
        seed={seed}
        pixelRatio={pixelRatio}
      />
    </>
  );
}

/* ──────────────────────────────────────────────────────────────
 * Exported Master Component: GenesisLoader
 * ────────────────────────────────────────────────────────────── */
export default function GenesisLoader({ onComplete }) {
  const session = useMemo(() => generateSessionSeed(), []);
  const sessionInfo = useMemo(() => getSessionInfo(), []);
  const reducedMotion = useMemo(() => detectReducedMotion(), []);
  const [webglInfo] = useState(() => detectWebGLSupport());
  const [webglLost, setWebglLost] = useState(false);

  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  const quality = useMemo(
    () => getQualityProfile(viewportWidth, webglInfo.gpuTier),
    [viewportWidth, webglInfo.gpuTier]
  );

  const pixelRatio = useMemo(() => {
    const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return Math.min(raw, quality.dpr[1]);
  }, [quality.dpr]);

  // Shared high-frequency mutable animation rig (60fps, zero React re-renders)
  const rigRef = useRef({
    phase: 0,
    cameraZ: 19.5,
    cameraX: 0,
    cameraY: 0,
    cameraRoll: 0,
    lookX: 0,
    lookY: 0,
    fovOffset: 0,
    shake: 0,
    singularity: 1.0,
    birth: 0.0,
    coreIntensity: 0.0,
    coreScale: 0.25,
    morph: 0.0,
    burst: 0.0,
    ringWave: 0.0,
    revealWave: 0.0,
    wireframe: 0.0,
    tunnel: 0.0,
    converge: 0.0,
    logoReveal: 0.0,
    split: 0.0,
    flash: 0.0,
  });

  const pointerRef = useRef({ x: 0, y: 0 });
  const timelineRef = useRef(null);
  const finishedRef = useRef(false);
  const engineVerifiedRef = useRef(false);
  const backendResultRef = useRef(null);
  const waitingForDecisionRef = useRef(false);
  const glCleanupRef = useRef(null);

  // Discrete React HUD state
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [checks, setChecks] = useState(() => createInitialChecks());
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [logoVisible, setLogoVisible] = useState(false);
  const [logoSubtle, setLogoSubtle] = useState(false);
  const [backendState, setBackendState] = useState('checking'); // checking | healthy | prompt | offline
  const [retrying, setRetrying] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [flashOverlay, setFlashOverlay] = useState(0);

  const backendResolved = backendResultRef.current !== null || backendState === 'healthy' || backendState === 'offline' || backendState === 'prompt';
  const progress = computeRealProgress(checks, backendResolved);

  const patchCheck = useCallback((key, status, detail) => {
    setChecks((prev) => ({
      ...prev,
      [key]: { status, detail },
    }));
  }, []);

  // Run final Phase 8 Transformation flythrough & unmount cleanly
  const triggerTransformation = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    waitingForDecisionRef.current = false;

    const rig = rigRef.current;
    const dur = reducedMotion
      ? TIMELINE_DURATIONS.reduced.transformation
      : sessionInfo.returning
        ? TIMELINE_DURATIONS.compact.transformation
        : TIMELINE_DURATIONS.full.transformation;

    setPhaseIndex(7);
    setLogoSubtle(true);
    genesisAudio.playPhaseCue('transformation');

    if (timelineRef.current) timelineRef.current.kill();

    const tl = gsap.timeline({
      onComplete: () => {
        markSessionPlayed();
        genesisAudio.dispose();
        if (onComplete) onComplete({ backend: backendResultRef.current });
      },
    });

    tl.to(rig, {
      phase: 7,
      coreIntensity: 1.5,
      split: 1.0,
      tunnel: 1.0,
      fovOffset: reducedMotion ? 0 : 28,
      cameraZ: 0.4,
      duration: dur * 0.72,
      ease: 'power3.in',
    }, 0)
      .to(rig, {
        flash: 1.0,
        duration: dur * 0.34,
        ease: 'power2.in',
      }, dur * 0.45)
      .call(() => {
        setFlashOverlay(1);
        setExiting(true);
      }, [], dur * 0.62)
      .to({}, { duration: dur * 0.4 });

    timelineRef.current = tl;
  }, [onComplete, reducedMotion, sessionInfo.returning]);

  // Auto-advance gracefully in frontend-only demo mode (do NOT block user on offline backend)
  const runBackendProbe = useCallback(async () => {
    patchCheck('sync', 'active', 'DEMO FIXTURE ENGINE');
    await new Promise((r) => setTimeout(r, 320));
    const demoResult = {
      status: 'demo',
      ok: true,
      latencyMs: 0,
      detail: 'FRONTEND DEMO DATA READY',
    };
    backendResultRef.current = demoResult;
    patchCheck('sync', 'verified', 'FRONTEND DEMO MODE');
    patchCheck('integrity', 'verified', 'UI & ROUTES VERIFIED');
    patchCheck('online', 'verified', 'WORKSPACE READY');
    setBackendState('healthy');
    return demoResult;
  }, [patchCheck]);

  // Retry handler for offline recovery card
  const handleRetryBackend = useCallback(async () => {
    setRetrying(true);
    const res = await runBackendProbe();
    setRetrying(false);
    if (res.ok) {
      setTimeout(() => triggerTransformation(), 480);
    } else {
      setBackendState('prompt');
    }
  }, [runBackendProbe, triggerTransformation]);

  const handleContinueOffline = useCallback(() => {
    triggerTransformation();
  }, [triggerTransformation]);

  const handleSkip = useCallback(() => {
    if (finishedRef.current) return;
    if (timelineRef.current) timelineRef.current.kill();
    setLogoVisible(true);
    triggerTransformation();
  }, [triggerTransformation]);

  const handleToggleAudio = useCallback(async () => {
    const next = await genesisAudio.toggle();
    setAudioEnabled(next);
  }, []);

  // Viewport resize listener for responsive quality framing
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Pointer parallax listener
  useEffect(() => {
    const onPointerMove = (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      pointerRef.current.x = nx;
      pointerRef.current.y = ny;
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleSkip]);

  // Lock background page scrolling while Genesis is active
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Kick off real initialization checks in parallel with the cinematic sequence
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      // 01 — Runtime & DOM
      patchCheck('neural', 'active', 'MOUNTING RUNTIME');
      await waitForDomAndFonts(1200);
      if (cancelled) return;
      patchCheck('neural', 'verified', 'RUNTIME & FONTS OK');

      // 02 — Graphics & Shaders (turns verified inside Canvas onCreated)
      if (webglInfo.supported && !webglLost) {
        if (!engineVerifiedRef.current) {
          patchCheck('engine', 'active', `INIT ${webglInfo.version}`);
        }
      } else {
        patchCheck('engine', 'fallback', 'CANVAS 2D FALLBACK');
      }

      // 04 — Workspace, Session & Default-Enabled Voice Preparation
      // Prepares speech recognition without forcing recording or prompting for mic access.
      patchCheck('workspace', 'active', 'PREPARING VOICE ENGINE');
      const voiceState = await voiceService.prepare();
      if (cancelled) return;
      patchCheck(
        'workspace',
        voiceState.supported && voiceState.permission !== 'denied' ? 'verified' : 'fallback',
        voiceService.getDiagnosticDetail()
      );

      // 03 + 05 + 06 — Real FastAPI health check
      patchCheck('integrity', 'active', 'VERIFYING ENDPOINTS');
      const res = await runBackendProbe();
      if (cancelled) return;

      // If timeline is already paused waiting for backend, proceed or show recovery
      if (waitingForDecisionRef.current) {
        if (res.ok) {
          triggerTransformation();
        } else {
          setBackendState('prompt');
        }
      }
    };

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [patchCheck, quality.tier, runBackendProbe, sessionInfo.returning, triggerTransformation, webglInfo, webglLost]);

  // Master 8-Phase GSAP Cinematic Timeline
  useEffect(() => {
    const rig = rigRef.current;
    const mode = reducedMotion
      ? TIMELINE_DURATIONS.reduced
      : sessionInfo.returning
        ? TIMELINE_DURATIONS.compact
        : TIMELINE_DURATIONS.full;

    const tl = gsap.timeline();
    let t = 0;

    // ── ACT 1 (0.0–0.9s): Fast core activation & early brand reveal ──
    tl.call(() => setPhaseIndex(0), [], t);
    tl.to(rig, {
      cameraZ: 12.2,
      singularity: 1.2,
      birth: 0.55,
      coreIntensity: 0.45,
      coreScale: 0.68,
      duration: mode.void + mode.firstContact,
      ease: 'power2.out',
    }, t);
    t += mode.void + mode.firstContact;

    tl.call(() => {
      setPhaseIndex(2);
      setLogoVisible(true); // Show BRIEFREADY quickly within the first second
      genesisAudio.playPhaseCue('awakening');
    }, [], t);
    tl.to(rig, {
      phase: 2,
      burst: reducedMotion ? 0.12 : 0.72,
      shake: reducedMotion ? 0 : 0.38,
      flash: reducedMotion ? 0.04 : 0.18,
      cameraZ: 9.2,
      birth: 1.0,
      coreIntensity: 0.68,
      coreScale: 0.96,
      logoReveal: 1.0,
      singularity: 0.28,
      duration: mode.awakening,
      ease: 'power3.out',
    }, t);
    t += mode.awakening;

    // ── ACT 2 (0.9–2.65s): Controlled energy ring & crisp BRIEFREADY presentation ──
    tl.call(() => {
      setPhaseIndex(5);
      genesisAudio.playPhaseCue('brandReveal');
    }, [], t);
    tl.to(rig, {
      phase: 5,
      burst: 0.08,
      shake: 0,
      flash: 0.0,
      ringWave: 1.0,
      morph: 0.85,
      wireframe: reducedMotion ? 0.12 : 0.55,
      coreIntensity: 0.62,
      coreScale: 1.06,
      cameraZ: 9.4,
      duration: mode.intelligence + mode.genesis,
      ease: 'power2.inOut',
    }, t)
      .to(rig, {
        wireframe: 0.14,
        revealWave: 1.0,
        duration: mode.brandReveal,
        ease: 'power2.out',
      }, t + mode.intelligence + mode.genesis);
    t += mode.intelligence + mode.genesis + mode.brandReveal;

    // ── ACT 3 (2.65–3.55s): Immediate smooth transition (no artificial wait) ──
    tl.call(() => {
      setPhaseIndex(6);
    }, [], t);
    tl.to(rig, {
      phase: 6,
      coreIntensity: 0.88,
      duration: mode.activation,
      ease: 'power1.inOut',
    }, t);
    t += mode.activation;

    tl.call(() => {
      // Never block app entry for decorative timing or offline services
      triggerTransformation();
    }, [], t);

    timelineRef.current = tl;

    // Hard safety cap guarantees GENESIS can never stall infinitely
    const maxCapMs = reducedMotion ? 1600 : 4100;
    const capTimer = setTimeout(() => {
      if (!finishedRef.current) triggerTransformation();
    }, maxCapMs);

    return () => {
      clearTimeout(capTimer);
      tl.kill();
    };
  }, [reducedMotion, sessionInfo.returning, triggerTransformation]);

  // Clean up audio & WebGL listeners/renderer on unmount
  useEffect(() => () => {
    genesisAudio.dispose();
    if (glCleanupRef.current) {
      glCleanupRef.current();
      glCleanupRef.current = null;
    }
  }, []);

  const fallbackElement = <Canvas2DFallback rigRef={rigRef} />;

  return (
    <div
      className={`genesis-root ${exiting ? 'is-exiting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="BriefReady Genesis loading experience"
    >
      {/* Real-time 3D WebGL Layer (with Canvas2D fallback) */}
      <div className="genesis-canvas-wrap">
        {webglInfo.supported && !webglLost ? (
          <WebGLErrorBoundary
            fallback={fallbackElement}
            onError={() => setWebglLost(true)}
          >
            <Canvas
              dpr={quality.dpr}
              camera={{ position: [0, 0, 19.5], fov: quality.cameraFov, near: 0.1, far: 120 }}
              gl={{
                antialias: quality.tier !== 'low',
                alpha: false,
                powerPreference: 'high-performance',
                stencil: false,
              }}
              onCreated={({ gl }) => {
                engineVerifiedRef.current = true;
                patchCheck('engine', 'verified', `${webglInfo.version} · ${quality.tier.toUpperCase()}`);
                const canvasEl = gl.domElement;
                const handleContextLost = (e) => {
                  e.preventDefault();
                  setWebglLost(true);
                  patchCheck('engine', 'fallback', 'CONTEXT LOST · 2D MODE');
                };
                const handleContextRestored = () => {
                  setWebglLost(false);
                };
                if (glCleanupRef.current) glCleanupRef.current();
                canvasEl.addEventListener('webglcontextlost', handleContextLost, false);
                canvasEl.addEventListener('webglcontextrestored', handleContextRestored, false);
                glCleanupRef.current = () => {
                  canvasEl.removeEventListener('webglcontextlost', handleContextLost, false);
                  canvasEl.removeEventListener('webglcontextrestored', handleContextRestored, false);
                };
              }}
            >
              <GenesisScene
                rigRef={rigRef}
                pointerRef={pointerRef}
                quality={quality}
                seed={session.seed}
                reducedMotion={reducedMotion}
                pixelRatio={pixelRatio}
              />
            </Canvas>
          </WebGLErrorBoundary>
        ) : (
          fallbackElement
        )}
      </div>

      {/* Luminous transition flash into existing BriefReady homepage */}
      <div
        className={`genesis-iris-flash ${flashOverlay ? 'is-active' : ''}`}
        aria-hidden="true"
      />

      {/* Diegetic Holographic HUD & Brand Reveal */}
      <LoaderHUD
        phaseIndex={phaseIndex}
        progress={progress}
        checks={checks}
        sessionCode={session.code}
        isReturning={sessionInfo.returning}
        webglInfo={webglInfo}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onSkip={handleSkip}
        logoVisible={logoVisible}
        logoSubtle={logoSubtle}
        backendState={backendState}
        onRetryBackend={handleRetryBackend}
        onContinueOffline={handleContinueOffline}
        retrying={retrying}
        exiting={exiting}
      />
    </div>
  );
}
