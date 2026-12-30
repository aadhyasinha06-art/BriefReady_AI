import { useState } from 'react';
import {
  Accessibility,
  Bell,
  Layout,
  Mic,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Type,
  User,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import {
  ACCENT_PRESETS,
  DENSITY_OPTIONS,
  FONT_OPTIONS,
  FONT_SCALES,
  HEADING_SCALES,
  WIDTH_OPTIONS,
} from '../theme/appearance';
import { useApp } from '../context/AppContext';

const SECTIONS = [
  { id: 'appearance', label: 'Appearance & Themes', icon: Palette },
  { id: 'typography', label: 'Typography', icon: Type },
  { id: 'layout', label: 'Layout & Density', icon: Layout },
  { id: 'accessibility', label: 'Accessibility & Motion', icon: Accessibility },
  { id: 'voice', label: 'Voice Preferences', icon: Mic },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'account', label: 'Account', icon: User },
];

export default function SettingsPage() {
  const { user, prefs, resolvedTheme, updatePrefs, resetAppearance, updateProfile, pushToast } = useApp();
  const [activeTab, setActiveTab] = useState('appearance');
  const [profileForm, setProfileForm] = useState({ name: user.name, role: user.role, workspace: user.workspace });
  const [pwForm, setPwForm] = useState({ current: '', next: '' });

  const handleSavePrefs = () => {
    pushToast('Appearance & workspace preferences saved locally', 'success');
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow">Appearance & Settings Control Center</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>Personalize BriefReady</h1>
          <p className="page-subtitle">
            Every theme, accent color, font family, and layout control applies live across every route in the app.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={resetAppearance}>
            <RotateCcw size={14} /> Reset Defaults
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSavePrefs}>
            <Save size={14} /> Save Preferences
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(210px, 240px) minmax(0, 1fr)', gap: 22, alignItems: 'start' }} className="settings-layout-grid">
        {/* Settings Subsection Navigation */}
        <nav className="surface-panel" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 3 }}>
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = activeTab === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveTab(s.id)}
                className={`nav-item ${active ? 'is-active' : ''}`}
                style={{ border: active ? '1px solid var(--accent-cyan-border)' : '1px solid transparent', background: active ? 'var(--accent-cyan-soft)' : 'transparent', width: '100%' }}
              >
                <span className="nav-item-left"><Icon size={15} /> {s.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Settings Canvas */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          {activeTab === 'appearance' && (
            <>
              <section className="surface-panel" style={{ padding: 24 }}>
                <h2 style={{ fontSize: 17, fontWeight: 700 }}>Theme Mode</h2>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Separately crafted dark and light design systems — never simple color inversion.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginTop: 18 }}>
                  {[
                    { id: 'dark', label: 'Dark Studio', icon: Moon, desc: 'Deep navy & crisp contrast' },
                    { id: 'light', label: 'Light Editorial', icon: Sun, desc: 'Clean paper daylight UI' },
                    { id: 'system', label: 'System Default', icon: Monitor, desc: `Following OS (${resolvedTheme})` },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = prefs.themeMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updatePrefs({ themeMode: m.id })}
                        className="surface-elevated"
                        style={{
                          padding: 16,
                          textAlign: 'left',
                          borderColor: active ? 'var(--accent-cyan)' : 'var(--border-default)',
                          background: active ? 'var(--accent-cyan-soft)' : 'var(--bg-elevated)',
                        }}
                      >
                        <Icon size={18} style={{ color: active ? 'var(--accent-cyan)' : 'var(--text-secondary)' }} />
                        <div style={{ fontWeight: 700, fontSize: 14, marginTop: 10 }}>{m.label}</div>
                        <div className="mono-meta" style={{ marginTop: 2 }}>{m.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="surface-panel" style={{ padding: 24 }}>
                <h2 style={{ fontSize: 17, fontWeight: 700 }}>Accent Palette</h2>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Updates active navigation, primary buttons, focus rings, charts, highlights, and progress bars globally.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: 10, marginTop: 18 }}>
                  {ACCENT_PRESETS.map((preset) => {
                    const swatch = resolvedTheme === 'light' ? preset.light : preset.dark;
                    const displaySwatch = preset.id === 'custom' ? prefs.customAccent : swatch;
                    const active = prefs.accentId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updatePrefs({ accentId: preset.id })}
                        className="surface-elevated"
                        style={{
                          padding: '11px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          borderColor: active ? 'var(--accent-cyan)' : 'var(--border-default)',
                        }}
                      >
                        <span style={{ width: 18, height: 18, borderRadius: '50%', background: displaySwatch, flexShrink: 0, border: '1px solid rgba(255,255,255,0.25)' }} />
                        <span style={{ fontSize: 12.5, fontWeight: 600 }}>{preset.name}</span>
                      </button>
                    );
                  })}
                </div>

                {prefs.accentId === 'custom' && (
                  <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <label htmlFor="custom-accent" className="field-label">Pick custom accent color:</label>
                    <input
                      id="custom-accent"
                      type="color"
                      value={prefs.customAccent}
                      onChange={(e) => updatePrefs({ customAccent: e.target.value })}
                      style={{ width: 46, height: 34, border: 'none', borderRadius: 6, background: 'transparent', cursor: 'pointer' }}
                    />
                    <span className="mono-meta">{prefs.customAccent.toUpperCase()}</span>
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === 'typography' && (
            <section className="surface-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 700 }}>Font Family</h2>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Preview and switch across 7 curated typefaces loaded cleanly via Google Fonts.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12, marginTop: 16 }}>
                  {FONT_OPTIONS.map((f) => {
                    const active = prefs.fontId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updatePrefs({ fontId: f.id })}
                        className="surface-elevated"
                        style={{
                          padding: 16,
                          textAlign: 'left',
                          fontFamily: f.stack,
                          borderColor: active ? 'var(--accent-cyan)' : 'var(--border-default)',
                          background: active ? 'var(--accent-cyan-soft)' : 'var(--bg-elevated)',
                        }}
                      >
                        <div style={{ fontSize: 18, fontWeight: 700 }}>{f.label}</div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                          Think Beyond. Build Without Limits.
                        </div>
                        <div className="mono-meta" style={{ marginTop: 6 }}>{f.vibe}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                <div className="field">
                  <label className="field-label">Base Font Size Scale</label>
                  <select className="select" value={prefs.fontScale} onChange={(e) => updatePrefs({ fontScale: e.target.value })}>
                    {FONT_SCALES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Heading Scale</label>
                  <select className="select" value={prefs.headingScale} onChange={(e) => updatePrefs({ headingScale: e.target.value })}>
                    {HEADING_SCALES.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Live Typography Preview */}
              <div className="surface-elevated" style={{ padding: 20 }}>
                <div className="mono-meta">LIVE PREVIEW</div>
                <h3 style={{ fontSize: 'calc(1.6rem * var(--heading-scale, 1))', fontWeight: 700, marginTop: 8 }}>
                  From Unclear Requests To Development Clarity.
                </h3>
                <p style={{ marginTop: 8, color: 'var(--text-secondary)', maxWidth: 620 }}>
                  Every requirement statement is paired with verbatim client evidence, ambiguity signals,
                  and prioritized clarification questions before sprint kickoff.
                </p>
              </div>
            </section>
          )}

          {activeTab === 'layout' && (
            <section className="surface-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 700 }}>Layout Density</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginTop: 12 }}>
                  {DENSITY_OPTIONS.map((d) => {
                    const active = prefs.density === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => updatePrefs({ density: d.id })}
                        className="surface-elevated"
                        style={{
                          padding: 14,
                          fontWeight: 600,
                          borderColor: active ? 'var(--accent-cyan)' : 'var(--border-default)',
                          background: active ? 'var(--accent-cyan-soft)' : 'var(--bg-elevated)',
                        }}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <label className="field-label">Content Width Preference</label>
                <select className="select" value={prefs.contentWidth} onChange={(e) => updatePrefs({ contentWidth: e.target.value })}>
                  {WIDTH_OPTIONS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                </select>
              </div>

              {[
                { key: 'showIntroLoader', label: 'Show GENESIS intro animation on launch', desc: '3.5-second cinematic intro. Disable to jump straight into BriefReady.' },
                { key: 'sidebarCollapsed', label: 'Start with sidebar collapsed', desc: 'Maximizes horizontal workspace area on laptops.' },
                { key: 'reducedVisualDensity', label: 'Reduced visual density', desc: 'Flattens shadows and decorative surface gradients.' },
              ].map((t) => (
                <label key={t.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingTop: 12, borderTop: '1px solid var(--border-subtle)', cursor: 'pointer' }}>
                  <span>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{t.label}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t.desc}</div>
                  </span>
                  <input type="checkbox" checked={Boolean(prefs[t.key])} onChange={(e) => updatePrefs({ [t.key]: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--accent-cyan)' }} />
                </label>
              ))}
            </section>
          )}

          {activeTab === 'accessibility' && (
            <section className="surface-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700 }}>Accessibility & Motion</h2>
              {[
                { key: 'highContrast', label: 'Higher contrast mode', desc: 'Strengthens border visibility and secondary text contrast.' },
                { key: 'reducedMotion', label: 'Reduced motion', desc: 'Minimizes animations and transitions across all pages.' },
                { key: 'strongFocus', label: 'Enhanced keyboard focus indicators', desc: 'Displays high-visibility outlines on focused controls.' },
              ].map((t) => (
                <label key={t.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }}>
                  <span>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{t.label}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t.desc}</div>
                  </span>
                  <input type="checkbox" checked={Boolean(prefs[t.key])} onChange={(e) => updatePrefs({ [t.key]: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--accent-cyan)' }} />
                </label>
              ))}
            </section>
          )}

          {activeTab === 'voice' && (
            <section className="surface-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700 }}>Voice Assistant Preferences</h2>
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                <span>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Keep voice engine enabled & ready by default</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Prepares Web Speech API automatically at launch. Microphone access is still requested only when you click Listen.</div>
                </span>
                <input type="checkbox" checked={Boolean(prefs.voiceAutoReady)} onChange={(e) => updatePrefs({ voiceAutoReady: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--accent-cyan)' }} />
              </label>
            </section>
          )}

          {activeTab === 'notifications' && (
            <section className="surface-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700 }}>Notification Preferences</h2>
              {[
                { key: 'notifyAnalysis', label: 'Analysis completion alerts', desc: 'Notify when simulated requirement scans complete.' },
                { key: 'notifyClarifications', label: 'Clarification reminders', desc: 'Highlight unresolved client questions.' },
                { key: 'notifyProduct', label: 'Product & tip updates', desc: 'Show workspace tips inside Notification Center.' },
              ].map((t) => (
                <label key={t.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }}>
                  <span>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{t.label}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t.desc}</div>
                  </span>
                  <input type="checkbox" checked={Boolean(prefs[t.key])} onChange={(e) => updatePrefs({ [t.key]: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--accent-cyan)' }} />
                </label>
              ))}
            </section>
          )}

          {activeTab === 'account' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <section className="surface-panel" style={{ padding: 24 }}>
                <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 14 }}>Account Details</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    updateProfile(profileForm);
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                >
                  <div className="field">
                    <label className="field-label">Display Name</label>
                    <input className="input" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="field-label">Role</label>
                    <input className="input" value={profileForm.role} onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="field-label">Workspace</label>
                    <input className="input" value={profileForm.workspace} onChange={(e) => setProfileForm({ ...profileForm, workspace: e.target.value })} />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                    <Save size={14} /> Update Account
                  </button>
                </form>
              </section>

              <section className="surface-panel" style={{ padding: 24 }}>
                <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>Password Interface</h2>
                <p className="mono-meta" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
                  <ShieldCheck size={13} /> Demo simulation only — no server password is stored.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (pwForm.next.length < 6) {
                      pushToast('New password must be at least 6 characters', 'error');
                      return;
                    }
                    setPwForm({ current: '', next: '' });
                    pushToast('Password change simulated for demo', 'success');
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <input type="password" className="input" placeholder="Current password" value={pwForm.current} onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })} />
                  <input type="password" className="input" placeholder="New password (6+ chars)" value={pwForm.next} onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })} />
                  <button type="submit" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
                    Update Password (Demo)
                  </button>
                </form>
              </section>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 820px) {
          .settings-layout-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </AppShell>
  );
}
