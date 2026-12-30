import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_HISTORY,
  INITIAL_NOTIFICATIONS,
  INITIAL_PROJECTS,
  buildSimulatedAnalysis,
} from '../data/fixtures';
import {
  DEFAULT_PREFS,
  applyAppearanceToDocument,
  loadSavedAppearance,
  saveAppearance,
} from '../theme/appearance';
import { listProjectsRemote, mapGeminiAnalysisToProjectPatch } from '../services/api';
import { voiceService } from '../services/voiceService';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState({
    name: 'Aarav Mehta',
    email: 'aarav@briefready.demo',
    role: 'Product Architect',
    workspace: 'Codex Hackathon Studio',
    bio: 'Building evidence-linked project specifications for fast-moving product and engineering teams.',
    location: 'Bengaluru, IN',
    authenticated: true,
    isDemo: true,
  });

  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [history, setHistory] = useState(INITIAL_HISTORY);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [prefs, setPrefs] = useState(() => loadSavedAppearance());
  const [resolvedTheme, setResolvedTheme] = useState('dark');
  const [toasts, setToasts] = useState([]);
  const [commandOpen, setCommandOpen] = useState(false);

  // Live apply appearance system across the entire app
  useEffect(() => {
    const resolved = applyAppearanceToDocument(prefs);
    setResolvedTheme(resolved);
    saveAppearance(prefs);

    if (prefs.themeMode !== 'system' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => {
      const next = applyAppearanceToDocument(prefs);
      setResolvedTheme(next);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [prefs]);

  // Automatically prepare voice engine when ready (never auto-records)
  useEffect(() => {
    if (prefs.voiceAutoReady && !voiceService.getState().initialized) {
      voiceService.prepare();
    }
  }, [prefs.voiceAutoReady]);

  // Hydrate persisted SQLite Gemini projects on initial load (survives browser refresh)
  useEffect(() => {
    const controller = new AbortController();
    listProjectsRemote(controller.signal)
      .then((rows) => {
        if (!Array.isArray(rows) || rows.length === 0) return;
        const hydrated = rows.map((row) => {
          const base = {
            id: `db-${row.id}`,
            name: row.name,
            category: row.category || 'Web Application',
            status: row.status || 'draft',
            clarityScore: 0,
            riskLevel: 'medium',
            completeness: 0,
            updatedAt: row.updated_at || row.created_at,
            description: row.description || '',
            objectives: '',
            techPreferences: '',
            additionalContext: '',
            rawClientMessage: row.raw_request || '',
            remoteProjectId: row.id,
            requirements: [],
            signals: {
              vaguePhrases: [],
              contradictions: [],
              scopeRisks: [],
              dependencies: [],
              technicalUncertainties: [],
              assumptions: [],
              constraints: [],
            },
            brief: {
              overview: row.description || '',
              problemStatement: '',
              objectives: '',
              functionalRequirements: '',
              nonFunctionalRequirements: '',
              techStack: '',
              scope: '',
              outOfScope: '',
              deliverables: '',
              assumptions: '',
              constraints: '',
              dependencies: '',
              acceptanceCriteria: '',
            },
            clarifications: [],
            roadmap: [],
          };
          if (row.latest_analysis) {
            const patch = mapGeminiAnalysisToProjectPatch(
              {
                project_id: row.id,
                model: row.latest_model || 'gemini',
                project_overview: row.latest_analysis.project_overview,
                extracted_details: row.latest_analysis.extracted_details,
              },
              row.raw_request || ''
            );
            return { ...base, ...patch };
          }
          return base;
        });

        setProjects((prev) => {
          const existingRemoteIds = new Set(prev.map((p) => p.remoteProjectId).filter(Boolean));
          const fresh = hydrated.filter((h) => !existingRemoteIds.has(h.remoteProjectId));
          return fresh.length ? [...fresh, ...prev] : prev;
        });

        const hydratedHist = hydrated
          .filter((h) => h.aiSource === 'gemini')
          .map((h) => ({
            id: `hist-db-${h.remoteProjectId}`,
            projectId: h.id,
            projectName: h.name,
            date: h.updatedAt,
            clarityScore: h.clarityScore,
            riskLevel: h.riskLevel,
            confirmed: h.requirements.filter((r) => r.classification === 'confirmed').length,
            unclear: h.requirements.filter((r) => r.classification === 'unclear').length,
            missing: h.requirements.filter((r) => r.classification === 'missing').length,
            status: 'completed',
            note: `Persisted Gemini analysis (${h.aiModel}).`,
          }));

        if (hydratedHist.length) {
          setHistory((prev) => {
            const existingIds = new Set(prev.map((x) => x.id));
            const newRows = hydratedHist.filter((x) => !existingIds.has(x.id));
            return newRows.length ? [...newRows, ...prev] : prev;
          });
        }
      })
      .catch(() => {
        // Backend offline — gracefully keep existing frontend demo state
      });

    return () => controller.abort();
  }, []);

  // Global Cmd/Ctrl+K command palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pushToast = useCallback((message, type = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addNotification = useCallback((entry) => {
    setNotifications((prev) => [
      { id: `ntf-${Date.now()}`, time: 'Just now', read: false, ...entry },
      ...prev,
    ]);
  }, []);

  const copyText = useCallback(
    async (text, label = 'Copied to clipboard') => {
      try {
        await navigator.clipboard.writeText(text);
        pushToast(label, 'success');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        pushToast(label, 'success');
      }
    },
    [pushToast]
  );

  // Auth demo
  const loginDemo = useCallback(
    ({ email, name }) => {
      setUser((prev) => ({
        ...prev,
        name: name || (email ? email.split('@')[0].replace(/[._-]/g, ' ') : prev.name),
        email: email || prev.email,
        authenticated: true,
        isDemo: true,
      }));
      pushToast('Signed in to demo workspace', 'success');
    },
    [pushToast]
  );

  const logoutDemo = useCallback(() => {
    setUser((prev) => ({ ...prev, authenticated: false }));
    pushToast('Signed out of demo session', 'info');
  }, [pushToast]);

  const updateProfile = useCallback(
    (patch) => {
      setUser((prev) => ({ ...prev, ...patch }));
      pushToast('Profile updated for current session', 'success');
    },
    [pushToast]
  );

  // Appearance & Prefs
  const updatePrefs = useCallback((patch) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs((prev) => {
      const nextMode = resolvedTheme === 'dark' ? 'light' : 'dark';
      return { ...prev, themeMode: nextMode };
    });
  }, [resolvedTheme]);

  const resetAppearance = useCallback(() => {
    setPrefs({ ...DEFAULT_PREFS });
    pushToast('Appearance reset to defaults', 'info');
  }, [pushToast]);

  // Project CRUD
  const createProject = useCallback(
    (input) => {
      const id = `prj-${Date.now().toString(36)}`;
      const newProject = {
        id,
        name: input.name.trim(),
        category: input.category || 'Web Application',
        status: 'draft',
        clarityScore: 0,
        riskLevel: 'medium',
        completeness: 0,
        updatedAt: new Date().toISOString(),
        description: input.description || '',
        objectives: input.objectives || '',
        techPreferences: input.techPreferences || '',
        additionalContext: input.additionalContext || '',
        rawClientMessage: input.rawClientMessage || '',
        requirements: [],
        signals: {
          vaguePhrases: [],
          contradictions: [],
          scopeRisks: [],
          dependencies: [],
          technicalUncertainties: [],
          assumptions: [],
          constraints: [],
        },
        brief: {
          overview: input.description || '',
          problemStatement: '',
          objectives: input.objectives || '',
          functionalRequirements: '',
          nonFunctionalRequirements: '',
          techStack: input.techPreferences || '',
          scope: '',
          outOfScope: '',
          deliverables: '',
          assumptions: '',
          constraints: input.additionalContext || '',
          dependencies: '',
          acceptanceCriteria: '',
        },
        clarifications: [],
        roadmap: [],
      };
      setProjects((prev) => [newProject, ...prev]);
      addNotification({
        type: 'project',
        title: `Project created: ${newProject.name}`,
        body: 'Ready to run simulated frontend analysis.',
        route: `/app/analysis/${id}/run`,
      });
      return newProject;
    },
    [addNotification]
  );

  const duplicateProject = useCallback(
    (projectId) => {
      const source = projects.find((p) => p.id === projectId);
      if (!source) return null;
      const copyId = `prj-${Date.now().toString(36)}`;
      const cloned = {
        ...JSON.parse(JSON.stringify(source)),
        id: copyId,
        name: `${source.name} (Copy)`,
        updatedAt: new Date().toISOString(),
      };
      setProjects((prev) => [cloned, ...prev]);
      pushToast(`Duplicated "${source.name}"`, 'success');
      return cloned;
    },
    [projects, pushToast]
  );

  const runDemoAnalysis = useCallback(
    (projectId) => {
      let generated = null;
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          generated = buildSimulatedAnalysis(p);
          return {
            ...p,
            status: 'analyzed',
            clarityScore: generated.clarityScore,
            completeness: generated.completeness,
            riskLevel: generated.riskLevel,
            requirements: generated.requirements,
            signals: generated.signals,
            brief: generated.brief,
            clarifications: generated.clarifications,
            roadmap: generated.roadmap,
            updatedAt: new Date().toISOString(),
          };
        })
      );

      if (generated) {
        const proj = projects.find((p) => p.id === projectId);
        const counts = {
          confirmed: generated.requirements.filter((r) => r.classification === 'confirmed').length,
          unclear: generated.requirements.filter((r) => r.classification === 'unclear').length,
          missing: generated.requirements.filter((r) => r.classification === 'missing').length,
        };
        setHistory((prev) => [
          {
            id: `hist-${Date.now()}`,
            projectId,
            projectName: proj?.name || 'Untitled Project',
            date: new Date().toISOString(),
            clarityScore: generated.clarityScore,
            riskLevel: generated.riskLevel,
            confirmed: counts.confirmed,
            unclear: counts.unclear,
            missing: counts.missing,
            status: 'completed',
            note: 'Simulated frontend demo analysis.',
          },
          ...prev,
        ]);
        addNotification({
          type: 'analysis',
          title: `Demo analysis completed: ${proj?.name || 'Project'}`,
          body: `Clarity ${generated.clarityScore}/100 · ${counts.unclear} unclear · ${counts.missing} missing.`,
          route: `/app/analysis/${projectId}`,
        });
      }
      return generated;
    },
    [addNotification, projects]
  );

  const applyRemoteAnalysis = useCallback(
    (projectId, apiResponse) => {
      const targetProj = projects.find((p) => p.id === projectId);
      const patch = mapGeminiAnalysisToProjectPatch(apiResponse, targetProj?.rawClientMessage || '');

      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, ...patch } : p))
      );

      const confirmed = patch.requirements.filter((r) => r.classification === 'confirmed').length;
      const unclear = patch.requirements.filter((r) => r.classification === 'unclear').length;
      const missing = patch.requirements.filter((r) => r.classification === 'missing').length;

      setHistory((prev) => [
        {
          id: `hist-gem-${Date.now()}`,
          projectId,
          projectName: targetProj?.name || patch.category,
          date: new Date().toISOString(),
          clarityScore: patch.clarityScore,
          riskLevel: patch.riskLevel,
          confirmed,
          unclear,
          missing,
          status: 'completed',
          note: `Live Gemini analysis (${apiResponse.model}).`,
        },
        ...prev,
      ]);

      addNotification({
        type: 'analysis',
        title: `Gemini analysis complete: ${targetProj?.name || patch.category}`,
        body: `${confirmed} extracted · ${missing} missing · Model: ${apiResponse.model}`,
        route: `/app/analysis/${projectId}`,
      });

      return patch;
    },
    [addNotification, projects]
  );

  const renameProject = useCallback(
    (projectId, newName) => {
      const cleaned = newName.trim();
      if (!cleaned) return;
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, name: cleaned, updatedAt: new Date().toISOString() } : p))
      );
      pushToast(`Renamed project to "${cleaned}"`, 'success');
    },
    [pushToast]
  );

  const deleteProject = useCallback(
    (projectId) => {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      pushToast('Project deleted from demo session', 'info');
    },
    [pushToast]
  );

  const updateRequirementClassification = useCallback(
    (projectId, reqId, nextClass) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          const updatedReqs = p.requirements.map((r) =>
            r.id === reqId ? { ...r, classification: nextClass } : r
          );
          const confirmed = updatedReqs.filter((r) => r.classification === 'confirmed').length;
          const total = Math.max(1, updatedReqs.length);
          const newScore = Math.min(98, Math.round(48 + (confirmed / total) * 50));
          return { ...p, requirements: updatedReqs, clarityScore: newScore, updatedAt: new Date().toISOString() };
        })
      );
      pushToast(`Updated requirement classification to ${nextClass.toUpperCase()}`, 'success');
    },
    [pushToast]
  );

  const updateProjectBrief = useCallback(
    (projectId, nextBrief) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, brief: { ...nextBrief }, updatedAt: new Date().toISOString() } : p
        )
      );
      pushToast('Brief draft saved for current session', 'success');
    },
    [pushToast]
  );

  const toggleClarificationStatus = useCallback((projectId, questionId) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          clarifications: p.clarifications.map((q) =>
            q.id === questionId ? { ...q, status: q.status === 'resolved' ? 'unresolved' : 'resolved' } : q
          ),
          updatedAt: new Date().toISOString(),
        };
      })
    );
  }, []);

  const updateClarificationText = useCallback(
    (projectId, questionId, nextText) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            clarifications: p.clarifications.map((q) =>
              q.id === questionId ? { ...q, question: nextText } : q
            ),
            updatedAt: new Date().toISOString(),
          };
        })
      );
      pushToast('Clarification question updated', 'success');
    },
    [pushToast]
  );

  const addTask = useCallback(
    (projectId, task) => {
      const id = `tsk-${Date.now().toString(36)}`;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, roadmap: [...p.roadmap, { id, status: 'pending', ...task }], updatedAt: new Date().toISOString() } : p
        )
      );
      pushToast('Task added to roadmap', 'success');
    },
    [pushToast]
  );

  const updateTask = useCallback((projectId, taskId, patch) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? { ...p, roadmap: p.roadmap.map((t) => (t.id === taskId ? { ...t, ...patch } : t)), updatedAt: new Date().toISOString() }
          : p
      )
    );
  }, []);

  const deleteTask = useCallback(
    (projectId, taskId) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, roadmap: p.roadmap.filter((t) => t.id !== taskId), updatedAt: new Date().toISOString() } : p
        )
      );
      pushToast('Task removed from roadmap', 'info');
    },
    [pushToast]
  );

  const deleteHistoryRecord = useCallback(
    (recordId) => {
      setHistory((prev) => prev.filter((h) => h.id !== recordId));
      pushToast('Analysis record deleted', 'info');
    },
    [pushToast]
  );

  const markNotificationRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    pushToast('All notifications marked read', 'success');
  }, [pushToast]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    pushToast('Notifications cleared', 'info');
  }, [pushToast]);

  const value = useMemo(
    () => ({
      user,
      projects,
      history,
      notifications,
      prefs: { ...prefs, theme: resolvedTheme },
      resolvedTheme,
      toasts,
      commandOpen,
      setCommandOpen,
      pushToast,
      dismissToast,
      copyText,
      loginDemo,
      logoutDemo,
      updateProfile,
      updatePrefs,
      toggleTheme,
      resetAppearance,
      createProject,
      duplicateProject,
      runDemoAnalysis,
      applyRemoteAnalysis,
      renameProject,
      deleteProject,
      updateRequirementClassification,
      updateProjectBrief,
      toggleClarificationStatus,
      updateClarificationText,
      addTask,
      updateTask,
      deleteTask,
      deleteHistoryRecord,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      unreadCount: notifications.filter((n) => !n.read).length,
      primaryProjectId: projects[0]?.id || null,
    }),
    [
      user,
      projects,
      history,
      notifications,
      prefs,
      resolvedTheme,
      toasts,
      commandOpen,
      pushToast,
      dismissToast,
      copyText,
      loginDemo,
      logoutDemo,
      updateProfile,
      updatePrefs,
      toggleTheme,
      resetAppearance,
      createProject,
      duplicateProject,
      runDemoAnalysis,
      applyRemoteAnalysis,
      renameProject,
      deleteProject,
      updateRequirementClassification,
      updateProjectBrief,
      toggleClarificationStatus,
      updateClarificationText,
      addTask,
      updateTask,
      deleteTask,
      deleteHistoryRecord,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
