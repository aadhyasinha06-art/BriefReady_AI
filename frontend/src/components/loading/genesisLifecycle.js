/**
 * BRIEFREADY — GENESIS PROTOCOL
 * Real application initialization lifecycle.
 *
 * Truth-in-diagnostics principle:
 * Every reported check reflects a real browser, graphics, session, or
 * FastAPI backend probe. Never claims a service is online unless verified.
 */

const BACKEND_HEALTH_URL = 'http://127.0.0.1:8000/api/health';
const SESSION_SEEN_KEY = 'briefready_genesis_seen';
const INTRO_PLAYED_KEY = 'briefready_genesis_played_session';

export function detectReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let cachedWebGLInfo = null;

export function detectWebGLSupport() {
  if (cachedWebGLInfo) return cachedWebGLInfo;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const gl =
      canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { antialias: false }) ||
      canvas.getContext('experimental-webgl');

    if (!gl) {
      cachedWebGLInfo = { supported: false, version: null, renderer: 'Unavailable', gpuTier: 'low' };
      return cachedWebGLInfo;
    }

    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const version = isWebGL2 ? 'WebGL 2.0' : 'WebGL 1.0';
    let renderer = 'Hardware Accelerated';

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || renderer;
    }

    const lower = renderer.toLowerCase();
    let gpuTier = 'balanced';

    if (
      lower.includes('swiftshader') ||
      lower.includes('software') ||
      lower.includes('llvmpipe') ||
      lower.includes('microsoft basic')
    ) {
      gpuTier = 'low';
    } else if (
      lower.includes('intel') ||
      lower.includes('iris') ||
      lower.includes('uhd') ||
      lower.includes('hd graphics') ||
      lower.includes('mali') ||
      lower.includes('adreno')
    ) {
      gpuTier = 'balanced';
    } else if (
      lower.includes('nvidia') ||
      lower.includes('rtx') ||
      lower.includes('gtx') ||
      lower.includes('radeon rx') ||
      lower.includes('apple m')
    ) {
      gpuTier = 'high';
    }

    // Do NOT forcibly call WEBGL_lose_context.loseContext() — it causes
    // spurious "THREE.WebGLRenderer: Context Lost" console warnings in Chromium.
    cachedWebGLInfo = {
      supported: true,
      version,
      renderer: shortenRendererName(renderer),
      gpuTier,
    };
    return cachedWebGLInfo;
  } catch {
    cachedWebGLInfo = { supported: false, version: null, renderer: 'Unavailable', gpuTier: 'low' };
    return cachedWebGLInfo;
  }
}

function shortenRendererName(raw) {
  if (!raw) return 'Integrated GPU';
  const cleaned = raw
    .replace(/ANGLE\s*\(/i, '')
    .replace(/Direct3D11.*$/i, '')
    .replace(/OpenGL.*$/i, '')
    .replace(/\)$/, '')
    .replace(/,\s*$/, '')
    .trim();
  return cleaned.length > 36 ? `${cleaned.slice(0, 33)}…` : cleaned || 'Integrated GPU';
}

export function getSessionInfo() {
  try {
    const returning = window.localStorage.getItem(SESSION_SEEN_KEY) === '1';
    const alreadyPlayedInTab = window.sessionStorage.getItem(INTRO_PLAYED_KEY) === '1';
    return { returning, alreadyPlayedInTab };
  } catch {
    return { returning: false, alreadyPlayedInTab: false };
  }
}

export function markSessionPlayed() {
  try {
    window.localStorage.setItem(SESSION_SEEN_KEY, '1');
    window.sessionStorage.setItem(INTRO_PLAYED_KEY, '1');
  } catch {
    // Storage restricted — safe to ignore
  }
}

export async function waitForDomAndFonts(timeoutMs = 1500) {
  if (document.readyState === 'loading') {
    await new Promise((resolve) => {
      document.addEventListener('DOMContentLoaded', resolve, { once: true });
      setTimeout(resolve, timeoutMs);
    });
  }

  if (document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  }

  return true;
}

/**
 * Probes the real BriefReady FastAPI backend health endpoint.
 * Returns verified status + measured round-trip latency in ms.
 */
export async function probeBackendHealth(timeoutMs = 2600) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();

  try {
    const response = await fetch(BACKEND_HEALTH_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });

    const latencyMs = Math.max(1, Math.round(performance.now() - started));

    if (!response.ok) {
      return {
        status: 'degraded',
        ok: false,
        latencyMs,
        detail: `HTTP ${response.status} from /api/health`,
      };
    }

    const data = await response.json();
    const isHealthy = data && data.status === 'healthy';

    return {
      status: isHealthy ? 'healthy' : 'degraded',
      ok: isHealthy,
      latencyMs,
      detail: isHealthy
        ? `API HEALTHY · ${latencyMs}ms`
        : `API UNEXPECTED · ${latencyMs}ms`,
    };
  } catch (error) {
    const latencyMs = Math.round(performance.now() - started);
    const isTimeout = error && error.name === 'AbortError';
    return {
      status: 'offline',
      ok: false,
      latencyMs,
      detail: isTimeout ? 'API TIMEOUT (127.0.0.1:8000)' : 'API UNREACHABLE (OFFLINE)',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function createInitialChecks() {
  return {
    neural: { status: 'pending', detail: 'AWAITING RUNTIME' },
    engine: { status: 'pending', detail: 'AWAITING SHADERS' },
    sync: { status: 'pending', detail: 'STANDBY' },
    workspace: { status: 'pending', detail: 'QUEUED' },
    integrity: { status: 'pending', detail: 'QUEUED' },
    online: { status: 'pending', detail: 'LOCKED' },
  };
}

/**
 * Computes honest overall initialization percentage (0–100).
 * Caps below 100% until all essential checks actually resolve.
 */
export function computeRealProgress(checks, backendResolved) {
  const weights = {
    neural: 18,
    engine: 18,
    sync: 22,
    workspace: 14,
    integrity: 14,
    online: 14,
  };

  let total = 0;
  for (const key of Object.keys(weights)) {
    const s = checks[key]?.status;
    if (s === 'verified' || s === 'fallback') {
      total += weights[key];
    } else if (s === 'degraded') {
      total += weights[key] * 0.6;
    } else if (s === 'offline') {
      total += weights[key] * 0.25;
    } else if (s === 'active') {
      total += weights[key] * 0.45;
    }
  }

  if (!backendResolved) {
    return Math.min(84, Math.round(total));
  }
  return Math.min(100, Math.round(total));
}
