import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, MapPin, Mail, Save, Settings, FolderKanban, History, Mic } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { useApp } from '../context/AppContext';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, projects, history, prefs, updateProfile, logoutDemo } = useApp();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: user.name,
    role: user.role,
    workspace: user.workspace,
    location: user.location || 'Bengaluru, IN',
    bio: user.bio || '',
  });

  const initials = (user.name || 'BR')
    .split(' ')
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const save = (e) => {
    e.preventDefault();
    updateProfile(form);
    setEditing(false);
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <span className="mono-eyebrow">Account Profile · Demo Session</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>Your Profile</h1>
          <p className="page-subtitle">Manage identity details, inspect session activity, and review active appearance preferences.</p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/app/settings" className="btn btn-secondary">
            <Settings size={14} /> Appearance & Settings
          </Link>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              logoutDemo();
              navigate('/login');
            }}
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 22, alignItems: 'start' }}>
        {/* Identity Panel */}
        <section className="surface-panel" style={{ padding: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 22 }}>
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-violet))',
                color: '#031018',
                fontFamily: 'var(--font-display)',
                fontSize: 24,
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {initials}
            </div>
            <div>
              <h2 style={{ fontSize: 21, fontWeight: 700 }}>{user.name}</h2>
              <div style={{ color: 'var(--accent-cyan)', fontSize: 13.5, fontWeight: 600 }}>{user.role}</div>
              <div className="mono-meta" style={{ marginTop: 4 }}>{user.workspace}</div>
            </div>
          </div>

          {!editing ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                {user.bio || 'No bio added yet.'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 14, borderTop: '1px solid var(--border-subtle)', fontSize: 13.5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)' }}>
                  <Mail size={14} /> {user.email}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)' }}>
                  <MapPin size={14} /> {user.location || 'Remote'}
                </span>
              </div>
              <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={() => setEditing(true)}>
                Edit Profile
              </button>
            </div>
          ) : (
            <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label className="field-label">Full Name</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="field">
                <label className="field-label">Role</label>
                <input className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
              </div>
              <div className="field">
                <label className="field-label">Workspace</label>
                <input className="input" value={form.workspace} onChange={(e) => setForm({ ...form, workspace: e.target.value })} />
              </div>
              <div className="field">
                <label className="field-label">Location</label>
                <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </div>
              <div className="field">
                <label className="field-label">Bio</label>
                <textarea className="textarea" style={{ minHeight: 80 }} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" className="btn btn-primary"><Save size={14} /> Save</button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </form>
          )}
        </section>

        {/* Activity & Active Preferences */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <section className="surface-panel" style={{ padding: 24 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>Session Activity Overview</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              <div className="surface-elevated" style={{ padding: 14 }}>
                <FolderKanban size={16} style={{ color: 'var(--accent-cyan)' }} />
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, marginTop: 6 }}>{projects.length}</div>
                <div className="mono-meta">Projects</div>
              </div>
              <div className="surface-elevated" style={{ padding: 14 }}>
                <History size={16} style={{ color: 'var(--accent-violet)' }} />
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, marginTop: 6 }}>{history.length}</div>
                <div className="mono-meta">Analyses</div>
              </div>
              <div className="surface-elevated" style={{ padding: 14 }}>
                <Mic size={16} style={{ color: 'var(--status-success)' }} />
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800, marginTop: 8 }}>ON</div>
                <div className="mono-meta">Voice Ready</div>
              </div>
            </div>
          </section>

          <section className="surface-panel" style={{ padding: 24 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Active Appearance Setup</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: 13 }}>
              <div className="surface-elevated" style={{ padding: 12 }}>
                <div className="mono-meta">THEME MODE</div>
                <div style={{ fontWeight: 600, marginTop: 4, textTransform: 'capitalize' }}>{prefs.themeMode}</div>
              </div>
              <div className="surface-elevated" style={{ padding: 12 }}>
                <div className="mono-meta">ACCENT</div>
                <div style={{ fontWeight: 600, marginTop: 4, textTransform: 'capitalize' }}>{prefs.accentId}</div>
              </div>
              <div className="surface-elevated" style={{ padding: 12 }}>
                <div className="mono-meta">FONT FAMILY</div>
                <div style={{ fontWeight: 600, marginTop: 4, textTransform: 'capitalize' }}>{prefs.fontId}</div>
              </div>
              <div className="surface-elevated" style={{ padding: 12 }}>
                <div className="mono-meta">DENSITY</div>
                <div style={{ fontWeight: 600, marginTop: 4, textTransform: 'capitalize' }}>{prefs.density}</div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
