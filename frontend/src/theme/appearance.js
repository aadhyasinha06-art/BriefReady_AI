/**
 * BRIEFREADY — PROJECT PHANTOM
 * Centralized Appearance, Accent, Typography & Layout Engine.
 * Updates CSS custom properties live across every route in the app.
 */

export const APPEARANCE_STORAGE_KEY = 'briefready_phantom_appearance_v1';

export const ACCENT_PRESETS = [
  { id: 'violet', name: 'BriefReady Violet', dark: '#8b5cf6', light: '#7c3aed' },
  { id: 'cyan', name: 'Command Cyan', dark: '#22d3ee', light: '#0284c7' },
  { id: 'blue', name: 'Electric Blue', dark: '#3b82f6', light: '#2563eb' },
  { id: 'emerald', name: 'Signal Green', dark: '#22c55e', light: '#059669' },
  { id: 'amber', name: 'Amber', dark: '#f59e0b', light: '#d97706' },
  { id: 'crimson', name: 'Crimson', dark: '#ef4444', light: '#e11d48' },
  { id: 'graphite', name: 'Graphite', dark: '#cbd5e1', light: '#334155' },
  { id: 'custom', name: 'Custom', dark: '#8b5cf6', light: '#7c3aed' },
];

export const FONT_OPTIONS = [
  { id: 'space-grotesk', label: 'Space Grotesk', stack: "'Space Grotesk', system-ui, sans-serif", vibe: 'Technical & crisp' },
  { id: 'inter', label: 'Inter', stack: "'Inter', system-ui, sans-serif", vibe: 'Neutral UI precision' },
  { id: 'manrope', label: 'Manrope', stack: "'Manrope', system-ui, sans-serif", vibe: 'Modern geometric' },
  { id: 'dm-sans', label: 'DM Sans', stack: "'DM Sans', system-ui, sans-serif", vibe: 'Clean editorial' },
  { id: 'plus-jakarta', label: 'Plus Jakarta Sans', stack: "'Plus Jakarta Sans', system-ui, sans-serif", vibe: 'Warm humanist' },
  { id: 'ibm-plex', label: 'IBM Plex Sans', stack: "'IBM Plex Sans', system-ui, sans-serif", vibe: 'Engineering clarity' },
  { id: 'outfit', label: 'Outfit', stack: "'Outfit', system-ui, sans-serif", vibe: 'Sleek futuristic' },
];

export const FONT_SCALES = [
  { id: 'sm', label: 'Small (14.5px)', px: '14.5px' },
  { id: 'md', label: 'Default (16px)', px: '16px' },
  { id: 'lg', label: 'Large (17.5px)', px: '17.5px' },
];

export const HEADING_SCALES = [
  { id: 'compact', label: 'Compact', factor: '0.92' },
  { id: 'normal', label: 'Balanced', factor: '1' },
  { id: 'expressive', label: 'Expressive', factor: '1.12' },
];

export const DENSITY_OPTIONS = [
  { id: 'compact', label: 'Compact', padY: '14px', gap: '12px' },
  { id: 'comfortable', label: 'Comfortable', padY: '26px', gap: '20px' },
  { id: 'spacious', label: 'Spacious', padY: '38px', gap: '28px' },
];

export const WIDTH_OPTIONS = [
  { id: 'focused', label: 'Focused (1160px)', value: '1160px' },
  { id: 'standard', label: 'Standard (1380px)', value: '1380px' },
  { id: 'wide', label: 'Full Fluid (1640px)', value: '1640px' },
];

export const DEFAULT_PREFS = {
  themeMode: 'dark', // 'dark' | 'light' | 'system'
  accentId: 'cyan',
  customAccent: '#8b5cf6',
  fontId: 'space-grotesk',
  fontScale: 'md',
  headingScale: 'normal',
  density: 'comfortable',
  contentWidth: 'standard',
  sidebarCollapsed: false,
  reducedVisualDensity: false,
  highContrast: false,
  reducedMotion: false,
  strongFocus: false,
  showIntroLoader: true,
  voiceAutoReady: true,
  notifyAnalysis: true,
  notifyClarifications: true,
  notifyProduct: false,
};

function hexToRgba(hex, alpha) {
  const clean = (hex || '#00e5ff').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(0, 229, 255, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveThemeMode(mode) {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
}

export function getAccentHex(prefs, resolvedTheme) {
  if (prefs.accentId === 'custom') return prefs.customAccent || '#00e5ff';
  const preset = ACCENT_PRESETS.find((a) => a.id === prefs.accentId) || ACCENT_PRESETS[0];
  return resolvedTheme === 'light' ? preset.light : preset.dark;
}

export function applyAppearanceToDocument(prefs) {
  if (typeof document === 'undefined') return 'dark';
  const root = document.documentElement;
  const resolvedTheme = resolveThemeMode(prefs.themeMode);
  const accentHex = getAccentHex(prefs, resolvedTheme);
  const fontOpt = FONT_OPTIONS.find((f) => f.id === prefs.fontId) || FONT_OPTIONS[0];
  const fontScale = FONT_SCALES.find((f) => f.id === prefs.fontScale) || FONT_SCALES[1];
  const headingScale = HEADING_SCALES.find((h) => h.id === prefs.headingScale) || HEADING_SCALES[1];
  const density = DENSITY_OPTIONS.find((d) => d.id === prefs.density) || DENSITY_OPTIONS[1];
  const width = WIDTH_OPTIONS.find((w) => w.id === prefs.contentWidth) || WIDTH_OPTIONS[1];

  root.setAttribute('data-theme', resolvedTheme);
  root.setAttribute('data-contrast', prefs.highContrast ? 'high' : 'normal');
  root.setAttribute('data-motion', prefs.reducedMotion ? 'reduced' : 'full');
  root.setAttribute('data-density', prefs.density);
  root.setAttribute('data-focus', prefs.strongFocus ? 'strong' : 'default');
  root.setAttribute('data-reduced-visual', prefs.reducedVisualDensity ? 'true' : 'false');

  root.style.setProperty('--accent-cyan', accentHex);
  root.style.setProperty('--accent-cyan-soft', hexToRgba(accentHex, resolvedTheme === 'light' ? 0.1 : 0.13));
  root.style.setProperty('--accent-cyan-border', hexToRgba(accentHex, resolvedTheme === 'light' ? 0.34 : 0.38));
  root.style.setProperty('--border-strong', hexToRgba(accentHex, 0.45));
  root.style.setProperty('--shadow-focus', `0 0 0 ${prefs.strongFocus ? '4px' : '3px'} ${hexToRgba(accentHex, prefs.strongFocus ? 0.45 : 0.28)}`);
  root.style.setProperty('--font-sans', fontOpt.stack);
  root.style.setProperty('--base-font-size', fontScale.px);
  root.style.setProperty('--heading-scale', headingScale.factor);
  root.style.setProperty('--content-pad-y', density.padY);
  root.style.setProperty('--section-gap', density.gap);
  root.style.setProperty('--content-max-width', width.value);

  return resolvedTheme;
}

export function loadSavedAppearance() {
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveAppearance(prefs) {
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage unavailable — continue in session state
  }
}
