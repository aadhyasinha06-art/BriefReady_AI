import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Bell,
  FileText,
  FolderKanban,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Mic,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PlusSquare,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  User,
  X,
} from 'lucide-react';
import { BrandMark } from '../ui';
import { useApp } from '../../context/AppContext';
import './shell.css';

function getPageTitle(pathname) {
  if (pathname.startsWith('/app/dashboard')) return 'Command Center';
  if (pathname === '/app/projects/new') return 'Create Project';
  if (pathname.startsWith('/app/projects/')) return 'Project Workspace';
  if (pathname === '/app/projects') return 'Projects';
  if (pathname.startsWith('/app/analysis/') && pathname.endsWith('/run')) return 'Analysis Pipeline';
  if (pathname.startsWith('/app/analysis/')) return 'Intelligence Analysis';
  if (pathname.startsWith('/app/brief/')) return 'Brief Studio';
  if (pathname.startsWith('/app/questions/')) return 'Clarification Center';
  if (pathname.startsWith('/app/roadmap/')) return 'Development Roadmap';
  if (pathname.startsWith('/app/history')) return 'Analysis History';
  if (pathname.startsWith('/app/assistant')) return 'AI Voice Assistant';
  if (pathname.startsWith('/app/notifications')) return 'Notifications';
  if (pathname.startsWith('/app/settings')) return 'Settings';
  if (pathname.startsWith('/app/profile')) return 'Profile';
  return 'Workspace';
}

export default function AppShell({ children, showProjectTabs = false }) {
  const {
    user,
    projects,
    prefs,
    resolvedTheme,
    toggleTheme,
    updatePrefs,
    unreadCount,
    setCommandOpen,
    primaryProjectId,
    logoutDemo,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const collapsed = Boolean(prefs.sidebarCollapsed);
  const activeProjectId = id || primaryProjectId;
  const activeProject = projects.find((p) => p.id === activeProjectId);
  const pageTitle = getPageTitle(location.pathname);

  const initials = (user.name || 'BR')
    .split(' ')
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const closeDrawer = () => setMobileOpen(false);

  const primaryItems = [
    { num: '01', label: 'Command Center', to: '/app/dashboard', icon: LayoutDashboard },
    { num: '02', label: 'Projects', to: '/app/projects', icon: FolderKanban, end: true, count: projects.length },
    { num: '03', label: 'Create Project', to: '/app/projects/new', icon: PlusSquare },
    ...(activeProjectId
      ? [
          { num: '04', label: 'AI Analysis', to: `/app/analysis/${activeProjectId}`, icon: ShieldAlert },
          { num: '05', label: 'Project Brief', to: `/app/brief/${activeProjectId}`, icon: FileText },
          { num: '06', label: 'Deliverables', to: `/app/deliverables/${activeProjectId}`, icon: FolderKanban },
          { num: '07', label: 'Clarifications', to: `/app/questions/${activeProjectId}`, icon: HelpCircle },
          { num: '08', label: 'Roadmap', to: `/app/roadmap/${activeProjectId}`, icon: Map },
          { num: '09', label: 'Final Report', to: `/app/report/${activeProjectId}`, icon: FileText },
        ]
      : []),
    { num: '10', label: 'Analysis History', to: '/app/history', icon: History },
    { num: '11', label: 'AI Voice Assistant', to: '/app/assistant', icon: Mic, dot: true },
  ];

  const secondaryItems = [
    { label: 'Notifications', to: '/app/notifications', icon: Bell, unread: unreadCount },
    { label: 'Settings', to: '/app/settings', icon: Settings },
    { label: 'Profile', to: '/app/profile', icon: User },
  ];

  return (
    <div className="rb-shell">
      <div className={`rb-backdrop ${mobileOpen ? 'is-open' : ''}`} onClick={closeDrawer} aria-hidden="true" />

      {/* ── Dedicated Left Command Rail (ALL major navigation) ── */}
      <aside className={`rb-rail ${mobileOpen ? 'is-open' : ''} ${collapsed ? 'is-collapsed' : ''}`} aria-label="Primary Sidebar Navigation">
        <div className="rb-rail-brand">
          <Link to="/" onClick={closeDrawer} title="BriefReady">
            <BrandMark compact={collapsed} />
          </Link>
          <button type="button" className="btn-icon rb-mobile-trigger" onClick={closeDrawer} aria-label="Close navigation">
            <X size={16} />
          </button>
        </div>

        <div className="rb-rail-ws">
          <span>{user.workspace}</span>
          <span style={{ color: 'var(--status-success)' }}>● ONLINE</span>
        </div>

        <div className="rb-rail-scroll">
          <nav aria-label="Primary navigation">
            <div className="rb-group-title">Primary</div>
            {primaryItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeDrawer}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) => `rb-link ${isActive ? 'is-active' : ''}`}
                >
                  <span className="rb-link-main">
                    <Icon size={16} style={{ flexShrink: 0 }} />
                    <span className="rb-link-label">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="mono-meta rb-link-meta" style={{ fontSize: 10 }}>{item.count}</span>
                  )}
                  {item.dot && (
                    <span className="rb-link-meta" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--status-success)' }} title="Voice engine ready" />
                  )}
                </NavLink>
              );
            })}
          </nav>

          <nav aria-label="System navigation">
            <div className="rb-group-title">System</div>
            {secondaryItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={closeDrawer}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) => `rb-link ${isActive ? 'is-active' : ''}`}
                >
                  <span className="rb-link-main">
                    <Icon size={16} style={{ flexShrink: 0 }} />
                    <span className="rb-link-label">{item.label}</span>
                  </span>
                  {item.unread > 0 && (
                    <span className="rb-unread rb-link-meta">{item.unread}</span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="rb-rail-foot">
          <button
            type="button"
            className="rb-collapse-btn"
            onClick={() => updatePrefs({ sidebarCollapsed: !collapsed })}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={15} /> : <><PanelLeftClose size={14} /> <span>Collapse Rail</span></>}
          </button>

          <Link to="/app/profile" onClick={closeDrawer} className="rb-operator" title={user.name}>
            <span className="rb-avatar">{initials}</span>
            <span className="rb-operator-meta" style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.name}
              </div>
              <div className="mono-meta" style={{ fontSize: 9.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.role}
              </div>
            </span>
          </Link>
        </div>
      </aside>

      {/* ── Main Content + Minimal Contextual Header (NO nav links) ── */}
      <div className={`rb-main ${collapsed ? 'is-collapsed' : ''}`}>
        <header className="rb-header no-print">
          <div className="rb-header-left">
            <button type="button" className="btn-icon rb-mobile-trigger" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu size={17} />
            </button>
            <div className="rb-header-crumb" aria-label="Current location">
              <span className="hide-sm">BRIEFREADY</span>
              <span className="hide-sm">/</span>
              <strong>{pageTitle}</strong>
              {showProjectTabs && activeProject && (
                <>
                  <span className="hide-sm">/</span>
                  <span className="hide-sm" style={{ color: 'var(--accent-cyan)' }}>{activeProject.name}</span>
                </>
              )}
            </div>
          </div>

          <div className="rb-header-right">
            <button type="button" className="rb-search-btn" onClick={() => setCommandOpen(true)} aria-label="Open global search and command palette">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Search size={13} />
                <span className="rb-search-label">Search / Command</span>
              </span>
              <kbd className="rb-hide-mobile" style={{ fontSize: 9.5 }}>CTRL K</kbd>
            </button>

            <Link to="/app/notifications" className="btn-icon" aria-label="Notifications" style={{ position: 'relative' }}>
              <Bell size={15} />
              {unreadCount > 0 && (
                <span style={{ position: 'absolute', top: 6, right: 6, width: 6, height: 6, background: 'var(--status-missing)' }} />
              )}
            </Link>

            <button
              type="button"
              className="btn-icon"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              title="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <div className="rb-menu-wrap" ref={menuRef}>
              <button
                type="button"
                className="rb-avatar"
                style={{ border: 'none', cursor: 'pointer' }}
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Profile menu"
              >
                {initials}
              </button>
              {menuOpen && (
                <div className="rb-menu-pop" role="menu">
                  <div style={{ padding: '6px 10px 8px', borderBottom: '1px solid var(--border-subtle)', marginBottom: 4 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700 }}>{user.name}</div>
                    <div className="mono-meta" style={{ fontSize: 9.5 }}>{user.email}</div>
                  </div>
                  <Link to="/app/profile" className="rb-menu-item" onClick={() => setMenuOpen(false)}>
                    <User size={13} /> Profile
                  </Link>
                  <Link to="/app/settings" className="rb-menu-item" onClick={() => setMenuOpen(false)}>
                    <Settings size={13} /> Appearance Lab
                  </Link>
                  <button
                    type="button"
                    className="rb-menu-item"
                    style={{ color: 'var(--status-missing)' }}
                    onClick={async () => {
                      setMenuOpen(false);
                      await logoutDemo();
                      navigate('/login');
                    }}
                  >
                    <LogOut size={13} /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="rb-content page-enter" key={location.pathname}>
          {showProjectTabs && activeProject && (
            <div className="rb-project-strip no-print">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="mono-meta">ACTIVE DOSSIER</span>
                <strong style={{ fontSize: 13.5 }}>{activeProject.name}</strong>
                <span className={`badge badge-${activeProject.riskLevel === 'low' ? 'success' : activeProject.riskLevel === 'high' ? 'missing' : 'unclear'}`}>
                  {activeProject.clarityScore}/100
                </span>
              </div>
              <div className="rb-strip-tabs">
                <NavLink to={`/app/projects/${activeProject.id}`} end className={({ isActive }) => `rb-strip-tab ${isActive ? 'is-active' : ''}`}>Overview</NavLink>
                <NavLink to={`/app/analysis/${activeProject.id}`} className={({ isActive }) => `rb-strip-tab ${isActive ? 'is-active' : ''}`}>AI Analysis</NavLink>
                <NavLink to={`/app/brief/${activeProject.id}`} className={({ isActive }) => `rb-strip-tab ${isActive ? 'is-active' : ''}`}>Brief</NavLink>
                <NavLink to={`/app/roadmap/${activeProject.id}`} className={({ isActive }) => `rb-strip-tab ${isActive ? 'is-active' : ''}`}>Roadmap</NavLink>
                <NavLink to={`/app/deliverables/${activeProject.id}`} className={({ isActive }) => `rb-strip-tab ${isActive ? 'is-active' : ''}`}>Deliverables</NavLink>
                <NavLink to={`/app/questions/${activeProject.id}`} className={({ isActive }) => `rb-strip-tab ${isActive ? 'is-active' : ''}`}>Clarifications</NavLink>
                <NavLink to={`/app/report/${activeProject.id}`} className={({ isActive }) => `rb-strip-tab ${isActive ? 'is-active' : ''}`}>Final Report</NavLink>
              </div>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
