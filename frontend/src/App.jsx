import { Component, Suspense, lazy, useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import GenesisLoader from './components/loading/GenesisLoader';
import { AppProvider, useApp } from './context/AppContext';
import { CommandPalette, ToastStack } from './components/ui';
import { loadSavedAppearance } from './theme/appearance';
import './styles/global.css';

// Ensures a WebGL/Three.js loader crash can never block text-based pages like Brief Studio.
class GenesisSafeBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    if (this.props.onFail) this.props.onFail();
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

// Lazy-load every dedicated page for fast initial load & Intel Iris Xe efficiency
const LandingPage = lazy(() => import('./pages/LandingPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ProjectExplorerPage = lazy(() => import('./pages/ProjectExplorerPage'));
const CreateProjectPage = lazy(() => import('./pages/CreateProjectPage'));
const ProjectWorkspacePage = lazy(() => import('./pages/ProjectWorkspacePage'));
const IntelligencePage = lazy(() => import('./pages/IntelligencePage'));
const AnalysisExperiencePage = lazy(() => import('./pages/AnalysisExperiencePage'));
const BriefStudioPage = lazy(() => import('./pages/BriefStudioPage'));
const ClarificationCenterPage = lazy(() => import('./pages/ClarificationCenterPage'));
const RoadmapPage = lazy(() => import('./pages/RoadmapPage'));
const DeliverablesPage = lazy(() => import('./pages/DeliverablesPage'));
const FinalReportPage = lazy(() => import('./pages/FinalReportPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const VoiceAssistantPage = lazy(() => import('./pages/VoiceAssistantPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function RouteSkeleton() {
  return (
    <div style={{ minHeight: '100vh', padding: 32, display: 'flex', flexDirection: 'column', gap: 16, background: 'var(--bg-canvas)' }}>
      <div className="skeleton" style={{ height: 42, width: 260 }} />
      <div className="skeleton" style={{ height: 140, width: '100%' }} />
      <div className="skeleton" style={{ height: 220, width: '100%' }} />
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, authReady } = useApp();
  const location = useLocation();
  if (!authReady) return <RouteSkeleton />;
  if (!user?.authenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
}

export default function App() {
  const [showGenesis, setShowGenesis] = useState(() => loadSavedAppearance().showIntroLoader !== false);

  const handleGenesisComplete = useCallback(() => {
    setShowGenesis(false);
  }, []);

  return (
    <AppProvider>
      <BrowserRouter>
        {showGenesis && (
          <GenesisSafeBoundary onFail={handleGenesisComplete}>
            <GenesisLoader onComplete={handleGenesisComplete} />
          </GenesisSafeBoundary>
        )}

        <div aria-hidden={showGenesis}>
          <Suspense fallback={<RouteSkeleton />}>
            <Routes>
              {/* Public Marketing & Auth Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="signup" />} />
              <Route path="/signup" element={<Navigate to="/register" replace />} />
              <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />

              {/* Real Multi-Page Authenticated Application Routes (/app/*) */}
              <Route path="/app" element={<Navigate to="/app/dashboard" replace />} />
              <Route path="/app/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/app/projects" element={<ProtectedRoute><ProjectExplorerPage /></ProtectedRoute>} />
              <Route path="/app/projects/new" element={<ProtectedRoute><CreateProjectPage /></ProtectedRoute>} />
              <Route path="/app/projects/:id" element={<ProtectedRoute><ProjectWorkspacePage /></ProtectedRoute>} />
              <Route path="/app/analysis/:id" element={<ProtectedRoute><IntelligencePage /></ProtectedRoute>} />
              <Route path="/app/analysis/:id/run" element={<ProtectedRoute><AnalysisExperiencePage /></ProtectedRoute>} />
              <Route path="/app/brief/:id" element={<ProtectedRoute><BriefStudioPage /></ProtectedRoute>} />
              <Route path="/app/deliverables/:id" element={<ProtectedRoute><DeliverablesPage /></ProtectedRoute>} />
              <Route path="/app/questions/:id" element={<ProtectedRoute><ClarificationCenterPage /></ProtectedRoute>} />
              <Route path="/app/roadmap/:id" element={<ProtectedRoute><RoadmapPage /></ProtectedRoute>} />
              <Route path="/app/report/:id" element={<ProtectedRoute><FinalReportPage /></ProtectedRoute>} />
              <Route path="/app/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
              <Route path="/app/assistant" element={<ProtectedRoute><VoiceAssistantPage /></ProtectedRoute>} />
              <Route path="/app/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
              <Route path="/app/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
              <Route path="/app/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

              {/* Friendly redirects from older short URLs */}
              <Route path="/dashboard" element={<Navigate to="/app/dashboard" replace />} />
              <Route path="/projects" element={<Navigate to="/app/projects" replace />} />
              <Route path="/projects/new" element={<Navigate to="/app/projects/new" replace />} />
              <Route path="/history" element={<Navigate to="/app/history" replace />} />
              <Route path="/voice" element={<Navigate to="/app/assistant" replace />} />
              <Route path="/notifications" element={<Navigate to="/app/notifications" replace />} />
              <Route path="/settings" element={<Navigate to="/app/settings" replace />} />
              <Route path="/profile" element={<Navigate to="/app/profile" replace />} />

              {/* 404 */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>

          <CommandPalette />
          <ToastStack />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
