/**
 * BRIEFREADY — GENESIS PROTOCOL
 * Central configuration: color tokens, timeline choreography,
 * responsive quality profiles, and controlled session randomness.
 */

export const GENESIS_COLORS = {
  void: '#020309',
  midnight: '#040b1a',
  navy: '#07142c',
  cyan: '#00e5ff',
  cyanBright: '#8ff6ff',
  ice: '#d6f7ff',
  violet: '#7c4dff',
  violetSoft: '#a78bfa',
  white: '#f4fbff',
  emerald: '#34d399',
  amber: '#fbbf24',
  danger: '#fb7185',
};

/**
 * Tight hackathon-ready cinematic timeline durations (in seconds).
 * Full cut targets ~3.55s total:
 *   0.0–1.0s  : Rapid neural core activation & brand reveal
 *   1.0–2.5s  : Controlled energy ring & crisp BRIEFREADY presentation
 *   2.5–3.55s : Smooth warp transition directly into the app
 */
export const TIMELINE_DURATIONS = {
  full: {
    void: 0.2,
    firstContact: 0.3,
    awakening: 0.4,
    intelligence: 0.55,
    genesis: 0.45,
    brandReveal: 0.75,
    activation: 0.2,
    transformation: 0.7,
  },
  compact: {
    void: 0.12,
    firstContact: 0.18,
    awakening: 0.28,
    intelligence: 0.38,
    genesis: 0.3,
    brandReveal: 0.58,
    activation: 0.15,
    transformation: 0.55,
  },
  reduced: {
    void: 0.08,
    firstContact: 0.08,
    awakening: 0.12,
    intelligence: 0.15,
    genesis: 0.1,
    brandReveal: 0.38,
    activation: 0.1,
    transformation: 0.24,
  },
};

export const PHASE_META = [
  { id: 0, key: 'void', label: 'THE VOID', code: 'PH-01' },
  { id: 1, key: 'firstContact', label: 'FIRST CONTACT', code: 'PH-02' },
  { id: 2, key: 'awakening', label: 'AWAKENING', code: 'PH-03' },
  { id: 3, key: 'intelligence', label: 'INTELLIGENCE', code: 'PH-04' },
  { id: 4, key: 'genesis', label: 'GENESIS', code: 'PH-05' },
  { id: 5, key: 'brandReveal', label: 'BRIEFREADY', code: 'PH-06' },
  { id: 6, key: 'activation', label: 'ACTIVATION', code: 'PH-07' },
  { id: 7, key: 'transformation', label: 'TRANSFORMATION', code: 'PH-08' },
];

export const DIAGNOSTIC_STAGES = [
  { id: 'neural', index: '01', label: 'NEURAL NETWORK INITIALIZATION' },
  { id: 'engine', index: '02', label: 'INTELLIGENCE ENGINE ACTIVATION' },
  { id: 'sync', index: '03', label: 'KNOWLEDGE SYNCHRONIZATION' },
  { id: 'workspace', index: '04', label: 'WORKSPACE GENERATION' },
  { id: 'integrity', index: '05', label: 'SYSTEM INTEGRITY VERIFICATION' },
  { id: 'online', index: '06', label: 'BRIEFREADY CORE ONLINE' },
];

/**
 * Deterministic PRNG (Mulberry32) so session randomness is controlled,
 * reproducible within a launch, and subtly unique across sessions.
 */
export function createSeededRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSessionSeed() {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  const code = `GEN-${(seed & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
  return { seed, code };
}

/**
 * Adaptive hardware quality profiles optimized for Intel Iris Xe
 * and integrated GPUs, plus dedicated mobile/tablet framing.
 */
export function getQualityProfile(viewportWidth, gpuTier = 'balanced') {
  const isMobile = viewportWidth < 768;
  const isTablet = viewportWidth >= 768 && viewportWidth < 1100;

  if (isMobile) {
    return {
      tier: 'mobile',
      dpr: [1, 1.25],
      universeParticles: 1650,
      tunnelParticles: 480,
      neuralNodes: 76,
      neuralMaxLinks: 2,
      shardCount: 24,
      ringSegments: 96,
      nucleusDetail: 4,
      cameraBaseZ: 10.6,
      cameraFov: 56,
      enableGrid: true,
      gridDivisions: 24,
    };
  }

  if (gpuTier === 'low') {
    return {
      tier: 'low',
      dpr: [1, 1.15],
      universeParticles: 2200,
      tunnelParticles: 600,
      neuralNodes: 96,
      neuralMaxLinks: 2,
      shardCount: 28,
      ringSegments: 108,
      nucleusDetail: 4,
      cameraBaseZ: 9.2,
      cameraFov: 52,
      enableGrid: true,
      gridDivisions: 28,
    };
  }

  if (isTablet || gpuTier === 'balanced') {
    return {
      tier: isTablet ? 'tablet' : 'balanced',
      dpr: [1, 1.4],
      universeParticles: isTablet ? 2800 : 3800,
      tunnelParticles: isTablet ? 760 : 1050,
      neuralNodes: isTablet ? 115 : 148,
      neuralMaxLinks: 3,
      shardCount: 38,
      ringSegments: 128,
      nucleusDetail: 5,
      cameraBaseZ: isTablet ? 9.4 : 8.6,
      cameraFov: isTablet ? 52 : 50,
      enableGrid: true,
      gridDivisions: 34,
    };
  }

  return {
    tier: 'high',
    dpr: [1, 1.6],
    universeParticles: 5600,
    tunnelParticles: 1450,
    neuralNodes: 184,
    neuralMaxLinks: 3,
    shardCount: 54,
    ringSegments: 160,
    nucleusDetail: 5,
    cameraBaseZ: 8.4,
    cameraFov: 50,
    enableGrid: true,
    gridDivisions: 42,
  };
}
