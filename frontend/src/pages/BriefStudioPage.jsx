import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Copy,
  Eye,
  Edit3,
  Printer,
  RotateCcw,
  Save,
  AlertCircle,
  FileText,
  Loader2,
  RefreshCw,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

import AppShell from '../components/layout/AppShell';
import AIArtifactsPanel from '../components/features/AIArtifactsPanel';
import {
  getProjectArtifactsRemote,
  getProjectRemote,
  mapGeminiAnalysisToProjectPatch,
  resetStudioBriefRemote,
  saveStudioBriefRemote,
} from '../services/api';
import {
  emptyStudioBrief,
  hasPopulatedSection,
  mapArtifactsToStudioBriefClient,
  normalizeStudioBrief,
  resolveBriefFromArtifacts,
} from '../utils/studioBriefMapper';
import { EmptyState } from '../components/ui';
import { useApp } from '../context/AppContext';

const BRIEF_SECTIONS = [
  { key: 'overview', label: '01 · Project Overview' },
  { key: 'problemStatement', label: '02 · Problem Statement' },
  { key: 'objectives', label: '03 · Project Objectives' },
  { key: 'functionalRequirements', label: '04 · Functional Requirements' },
  { key: 'nonFunctionalRequirements', label: '05 · Non-Functional Requirements' },
  { key: 'techStack', label: '06 · Proposed Technology Stack' },
  { key: 'scope', label: '07 · Project Scope' },
  { key: 'outOfScope', label: '08 · Out-of-Scope Items' },
  { key: 'deliverables', label: '09 · Deliverables' },
  { key: 'assumptions', label: '10 · Assumptions' },
  { key: 'constraints', label: '11 · Constraints' },
  { key: 'dependencies', label: '12 · Dependencies' },
  { key: 'acceptanceCriteria', label: '13 · Acceptance Criteria' },
];

const EMPTY_ARTIFACTS = {
  project_brief: null,
  deliverables: null,
  clarifications: null,
  copy_ready_report: null,
  studio_brief: null,
  generated_studio_brief: null,
  studio_brief_source: 'none',
};

function parseRemoteIdFromRoute(routeId) {
  if (!routeId) return null;
  const match = String(routeId).match(/^db-(\d+)$/);
  return match ? Number(match[1]) : null;
}

export default function BriefStudioPage() {
  const { id } = useParams();

  const {
    projects,
    projectsHydrated,
    updateProjectBrief,
    copyText,
    pushToast,
  } = useApp();

  const routeRemoteId = parseRemoteIdFromRoute(id);

  // Direct-fetch fallback if user lands on /app/brief/db-58 and it isn't in AppContext yet
  const [fallbackProject, setFallbackProject] = useState(null);
  const [fallbackLoading, setFallbackLoading] = useState(false);
  const [fallbackError, setFallbackError] = useState('');

  const matchedInContext = useMemo(() => {
    if (!id) return projects[0] || null;
    return projects.find((p) => String(p.id) === String(id)) || null;
  }, [projects, id]);

  useEffect(() => {
    setFallbackProject(null);
    setFallbackError('');
    setFallbackLoading(false);

    if (matchedInContext || !projectsHydrated || !routeRemoteId) {
      return undefined;
    }

    const controller = new AbortController();
    setFallbackLoading(true);

    getProjectRemote(routeRemoteId, controller.signal)
      .then((row) => {
        if (controller.signal.aborted || !row) return;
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
          rawClientMessage: row.raw_request || '',
          remoteProjectId: row.id,
          brief: emptyStudioBrief(),
        };
        if (row.latest_analysis) {
          const patch = mapGeminiAnalysisToProjectPatch(
            { ...row.latest_analysis, project_id: row.id, model: row.latest_model || 'gemini' },
            row.raw_request || ''
          );
          setFallbackProject({ ...base, ...patch });
        } else {
          setFallbackProject(base);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setFallbackError(err?.message || `Unable to load project #${routeRemoteId}.`);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setFallbackLoading(false);
      });

    return () => controller.abort();
  }, [matchedInContext, projectsHydrated, routeRemoteId]);

  const project = matchedInContext || fallbackProject;
  const projectKey = project?.id || null;
  const remoteProjectId = project?.remoteProjectId ?? null;

  // Keep a ref to latest project & dirty flag so async handlers never read stale closures
  const projectRef = useRef(project);
  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  const [draft, setDraft] = useState(() => normalizeStudioBrief(project?.brief));
  const [baseline, setBaseline] = useState(() => normalizeStudioBrief(project?.brief));
  const [briefSource, setBriefSource] = useState('session'); // 'user_edited' | 'ai_mapped' | 'session' | 'none'
  const [artifacts, setArtifacts] = useState(EMPTY_ARTIFACTS);
  const artifactsRef = useRef(EMPTY_ARTIFACTS);
  useEffect(() => {
    artifactsRef.current = artifacts;
  }, [artifacts]);
  const [staleAIUpdateAvailable, setStaleAIUpdateAvailable] = useState(false);

  const [mode, setMode] = useState('edit');
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  const activeProjectKeyRef = useRef(null);
  const requestSeqRef = useRef(0);

  // Deterministically resolve the 13 sections directly from artifacts/project so
  // populated backend data can never be hidden by stale local draft state or HMR.
  const resolvedBriefState = useMemo(
    () => resolveBriefFromArtifacts(artifacts, project),
    [artifacts, project]
  );

  const activeBrief = dirty
    ? draft
    : hasPopulatedSection(draft)
    ? draft
    : resolvedBriefState.brief;

  const activeSource = dirty
    ? briefSource
    : hasPopulatedSection(draft)
    ? briefSource
    : resolvedBriefState.source;

  // Single unified effect for switching projects + loading backend artifacts & saved 13-section brief
  useEffect(() => {
    if (!projectKey) return undefined;

    const currentProject = projectRef.current;
    const isProjectSwitch = activeProjectKeyRef.current !== projectKey;
    if (isProjectSwitch) {
      activeProjectKeyRef.current = projectKey;
      const initialBrief = normalizeStudioBrief(currentProject?.brief);
      setDraft(initialBrief);
      setBaseline(initialBrief);
      setDirty(false);
      dirtyRef.current = false;
      setBriefSource(remoteProjectId ? 'none' : 'session');
      setArtifacts(EMPTY_ARTIFACTS);
      artifactsRef.current = EMPTY_ARTIFACTS;
      setLoadError('');
      setSaveError('');
      setStaleAIUpdateAvailable(false);
    }

    if (!remoteProjectId) {
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const reqSeq = ++requestSeqRef.current;
    setLoading(true);
    setLoadError('');

    getProjectArtifactsRemote(remoteProjectId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted || reqSeq !== requestSeqRef.current) return;

        const safeData = data && typeof data === 'object' ? data : EMPTY_ARTIFACTS;
        artifactsRef.current = safeData;
        setArtifacts(safeData);

        const resolved = resolveBriefFromArtifacts(safeData, projectRef.current);

        if (!hasPopulatedSection(resolved.brief)) {
          setBriefSource('none');
          setLoadError('No saved AI artifacts or analysis found for this project yet.');
          return;
        }

        // Only overwrite the editor if the user has no unsaved edits on THIS project
        if (!dirtyRef.current || isProjectSwitch) {
          setDraft(resolved.brief);
          setBaseline(resolved.brief);
          setBriefSource(resolved.source);
          setDirty(false);
          dirtyRef.current = false;
          setStaleAIUpdateAvailable(false);
        } else {
          setStaleAIUpdateAvailable(true);
        }
      })
      .catch((error) => {
        if (error?.name !== 'AbortError' && reqSeq === requestSeqRef.current) {
          setLoadError(error?.message || 'Unable to load project brief from the backend.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted && reqSeq === requestSeqRef.current) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [projectKey, remoteProjectId, loadAttempt]);

  // Keep local draft hydrated if artifacts contain populated content while draft is empty and clean
  useEffect(() => {
    if (!dirtyRef.current && !hasPopulatedSection(draft) && hasPopulatedSection(resolvedBriefState.brief)) {
      setDraft(resolvedBriefState.brief);
      setBaseline(resolvedBriefState.brief);
      setBriefSource(resolvedBriefState.source);
    }
  }, [draft, resolvedBriefState]);

  // Synchronize editor when AIArtifactsPanel generates/updates an artifact (pure — no setState inside updater!)
  const handleArtifactsChange = useCallback((updater) => {
    const prev = artifactsRef.current || EMPTY_ARTIFACTS;
    const rawNext = typeof updater === 'function' ? updater(prev) : updater;
    const next = rawNext && typeof rawNext === 'object' ? rawNext : EMPTY_ARTIFACTS;
    const mapped = mapArtifactsToStudioBriefClient(next, projectRef.current);
    const merged = {
      ...next,
      generated_studio_brief: mapped || next.generated_studio_brief || null,
    };

    artifactsRef.current = merged;
    setArtifacts(merged);

    if (mapped) {
      if (!dirtyRef.current && !hasPopulatedSection(next.studio_brief)) {
        setDraft(mapped);
        setBaseline(mapped);
        setBriefSource('ai_mapped');
        setStaleAIUpdateAvailable(false);
      } else {
        setStaleAIUpdateAvailable(true);
      }
    }
  }, []);

  // Wait cleanly while initial SQLite project hydration runs on direct /app/brief/db-* load
  if (!matchedInContext && !fallbackProject && ((!projectsHydrated && routeRemoteId) || fallbackLoading)) {
    return (
      <AppShell>
        <div
          className="surface-panel"
          style={{ padding: 28, display: 'flex', alignItems: 'center', gap: 12 }}
        >
          <Loader2 size={18} className="is-spinning" />
          <span>Loading project dossier...</span>
        </div>
      </AppShell>
    );
  }

  if (!project) {
    return (
      <AppShell>
        <EmptyState
          icon={FileText}
          title={fallbackError ? 'Unable to load project brief' : 'No project brief available'}
          description={
            fallbackError || 'Create a project or select one from Projects to open the 13-section Brief Studio.'
          }
          action={
            <Link to="/app/projects" className="btn btn-primary">
              Back to Projects
            </Link>
          }
        />
      </AppShell>
    );
  }

  const handleChange = (key, value) => {
    setDraft((prev) => {
      const base =
        dirtyRef.current || hasPopulatedSection(prev)
          ? prev
          : resolveBriefFromArtifacts(artifactsRef.current, projectRef.current).brief;
      return {
        ...base,
        [key]: value,
      };
    });
    if (!dirtyRef.current && briefSource === 'none') {
      setBriefSource(resolvedBriefState.source);
    }
    setDirty(true);
    dirtyRef.current = true;
    if (saveError) setSaveError('');
  };

  const handleSave = async () => {
    if (saving) return;
    setSaveError('');

    const payload = normalizeStudioBrief(activeBrief);

    // Demo-only local project: explicitly inform user it is session-only
    if (!remoteProjectId) {
      updateProjectBrief(project.id, payload, { silent: true });
      setBaseline(payload);
      setDirty(false);
      dirtyRef.current = false;
      setBriefSource('session');
      pushToast(
        'Demo project — draft saved for the current browser session only (not persisted to backend).',
        'info'
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await saveStudioBriefRemote(remoteProjectId, payload);
      const persistedBrief = saved?.studio_brief
        ? normalizeStudioBrief(saved.studio_brief)
        : payload;

      artifactsRef.current = { ...artifactsRef.current, ...saved };
      setArtifacts((prev) => ({ ...prev, ...saved }));
      setDraft(persistedBrief);
      setBaseline(persistedBrief);
      setBriefSource('user_edited');
      setDirty(false);
      dirtyRef.current = false;
      setStaleAIUpdateAvailable(false);
      updateProjectBrief(project.id, persistedBrief, { silent: true });

      pushToast('Brief saved to SQLite database.', 'success');
    } catch (error) {
      const message = error?.message || 'Failed to save brief draft to backend.';
      setSaveError(message);
      pushToast(`Save failed: ${message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraft({ ...baseline });
    setDirty(false);
    dirtyRef.current = false;
    setSaveError('');
    pushToast('Reverted unsaved edits.', 'info');
  };

  const handleRestoreAIDraft = async () => {
    const aiBrief = artifacts.generated_studio_brief
      ? normalizeStudioBrief(artifacts.generated_studio_brief)
      : mapArtifactsToStudioBriefClient(artifacts, project);

    if (!aiBrief) {
      pushToast('No AI-generated brief available to restore.', 'warning');
      return;
    }

    if (remoteProjectId && (activeSource === 'user_edited' || hasPopulatedSection(artifacts.studio_brief))) {
      setSaving(true);
      setSaveError('');
      try {
        const res = await resetStudioBriefRemote(remoteProjectId);
        artifactsRef.current = { ...artifactsRef.current, ...res };
        setArtifacts((prev) => ({ ...prev, ...res }));
        const fresh = res?.generated_studio_brief
          ? normalizeStudioBrief(res.generated_studio_brief)
          : aiBrief;
        setDraft(fresh);
        setBaseline(fresh);
        setBriefSource('ai_mapped');
        setDirty(false);
        dirtyRef.current = false;
        setStaleAIUpdateAvailable(false);
        updateProjectBrief(project.id, fresh, { silent: true });
        pushToast('Restored AI-mapped 13-section brief.', 'success');
      } catch (err) {
        const msg = err?.message || 'Unable to clear saved draft on backend.';
        setSaveError(msg);
        pushToast(msg, 'error');
      } finally {
        setSaving(false);
      }
      return;
    }

    setDraft(aiBrief);
    setBaseline(aiBrief);
    setBriefSource('ai_mapped');
    setDirty(false);
    dirtyRef.current = false;
    setStaleAIUpdateAvailable(false);
    pushToast('Applied latest AI-mapped 13-section brief.', 'info');
  };

  const buildFullMarkdown = () => {
    const header = `# ${project.name} — Project Brief\n\n`;
    const body = BRIEF_SECTIONS.map(
      (section) =>
        `## ${section.label}\n\n${activeBrief[section.key] || '_Not specified_'}\n`
    ).join('\n');
    return header + body;
  };

  const handleRetry = () => {
    setLoadAttempt((prev) => prev + 1);
  };

  const sourceBadge =
    activeSource === 'user_edited'
      ? { cls: 'badge badge-success', label: 'Saved User Draft' }
      : activeSource === 'ai_mapped'
      ? { cls: 'badge badge-confirmed', label: 'AI-Mapped Draft' }
      : { cls: 'badge badge-draft', label: remoteProjectId ? 'Not Loaded' : 'Demo Session Only' };

  const hasAIDraft = Boolean(
    artifacts.generated_studio_brief || artifacts.project_brief || artifacts.deliverables
  );

  return (
    <AppShell showProjectTabs>
      {/* PAGE HEADER */}
      <div className="page-header no-print">
        <div>
          <span className="mono-eyebrow">Project Brief Studio</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>
            {project.name}
          </h1>
          <p className="page-subtitle">
            Editorial 13-section specification ready for stakeholder sign-off and clean PDF export.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className={sourceBadge.cls}>
            {activeSource === 'user_edited' ? <CheckCircle2 size={11} /> : <Sparkles size={11} />}
            {sourceBadge.label}
          </span>

          {dirty && (
            <span className="badge badge-unclear">
              <AlertCircle size={12} />
              Unsaved edits
            </span>
          )}

          <div
            style={{
              display: 'inline-flex',
              border: '1px solid var(--border-default)',
              borderRadius: 8,
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${mode === 'edit' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ borderRadius: 0 }}
              onClick={() => setMode('edit')}
            >
              <Edit3 size={13} />
              Edit
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'preview' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ borderRadius: 0 }}
              onClick={() => setMode('preview')}
            >
              <Eye size={13} />
              Preview
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => copyText(buildFullMarkdown(), 'Entire brief copied as Markdown')}
          >
            <Copy size={13} />
            Copy All
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
          >
            <Printer size={13} />
            Export PDF
          </button>

          {hasAIDraft && (activeSource === 'user_edited' || hasPopulatedSection(artifacts.studio_brief) || staleAIUpdateAvailable) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleRestoreAIDraft}
              disabled={saving}
              title="Revert 13-section editor back to the AI-mapped specification"
            >
              <Sparkles size={13} />
              Restore AI Draft
            </button>
          )}

          {dirty && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleReset}
              disabled={saving}
            >
              <RotateCcw size={13} />
              Reset
            </button>
          )}

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSave}
            disabled={!dirty || saving}
          >
            {saving ? <Loader2 size={13} className="is-spinning" /> : <Save size={13} />}
            {saving ? 'Saving…' : 'Save Draft'}
          </button>
        </div>
      </div>

      {/* STATUS BANNERS */}
      {loading && (
        <div
          className="surface-panel no-print"
          style={{ padding: 14, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}
        >
          <Loader2 size={16} className="is-spinning" />
          <span>Loading saved AI artifacts and 13-section brief...</span>
        </div>
      )}

      {loadError && (
        <div
          className="surface-panel no-print"
          style={{
            padding: 14,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertCircle size={17} color="var(--status-unclear)" />
            <span>{loadError}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetry}>
            <RefreshCw size={13} />
            Retry
          </button>
        </div>
      )}

      {saveError && (
        <div
          className="surface-panel no-print"
          style={{
            padding: 14,
            marginBottom: 16,
            borderColor: 'var(--status-missing-border)',
            background: 'var(--status-missing-bg)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertCircle size={17} color="var(--status-missing)" />
          <span>Could not save draft to backend: {saveError}</span>
        </div>
      )}

      {staleAIUpdateAvailable && (
        <div
          className="surface-panel no-print"
          style={{
            padding: 12,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span style={{ fontSize: 13 }}>
            Updated AI artifacts are available. Your current edits were preserved.
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleRestoreAIDraft}
            disabled={saving}
          >
            <Sparkles size={13} />
            Apply AI Draft
          </button>
        </div>
      )}

      {/* AI FEATURES 10–13 (shares single artifacts fetch with editor) */}
      <AIArtifactsPanel
        remoteProjectId={remoteProjectId}
        onCopy={copyText}
        artifacts={remoteProjectId ? artifacts : undefined}
        onArtifactsChange={remoteProjectId ? handleArtifactsChange : undefined}
      />

      {/* DOCUMENT STUDIO */}
      <div
        className="brief-studio-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(190px, 230px) minmax(0, 1fr)',
          gap: 22,
          alignItems: 'start',
        }}
      >
        {/* DOCUMENT OUTLINE */}
        <nav
          className="surface-panel no-print"
          style={{
            padding: 12,
            position: 'sticky',
            top: 82,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
          aria-label="Document sections"
        >
          <div className="mono-meta" style={{ padding: '4px 10px 8px', fontWeight: 600 }}>
            DOCUMENT OUTLINE
          </div>
          {BRIEF_SECTIONS.map((section) => (
            <a
              key={section.key}
              href={`#brief-sec-${section.key}`}
              className="nav-item"
              style={{ fontSize: 12, padding: '6px 10px' }}
            >
              <span className="nav-item-text">{section.label}</span>
            </a>
          ))}
        </nav>

        {/* DOCUMENT PAPER */}
        <article
          className="surface-panel brief-paper"
          data-brief-source={activeSource}
          style={{
            padding: 'clamp(24px, 4vw, 48px)',
            background: 'var(--bg-paper)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div
            style={{
              paddingBottom: 20,
              marginBottom: 28,
              borderBottom: '1px solid var(--border-default)',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <div className="mono-meta">BRIEFREADY · STRUCTURED SPECIFICATION</div>
              <h2 style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>{project.name}</h2>
            </div>
            <span className="badge badge-confirmed" style={{ alignSelf: 'center' }}>
              {project.category}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
            {BRIEF_SECTIONS.map((section) => {
              const sectionValue = activeBrief[section.key] || '';
              const rows = Math.min(12, Math.max(4, sectionValue.split('\n').length + 1));

              return (
                <section
                  key={section.key}
                  id={`brief-sec-${section.key}`}
                  data-section-key={section.key}
                  style={{ scrollMarginTop: 90 }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <h3
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 12,
                        fontWeight: 600,
                        letterSpacing: '0.1em',
                        color: 'var(--accent-cyan)',
                      }}
                    >
                      {section.label.toUpperCase()}
                    </h3>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm no-print"
                      onClick={() =>
                        copyText(
                          `${section.label}\n${sectionValue}`,
                          `Copied ${section.label}`
                        )
                      }
                    >
                      <Copy size={12} />
                      Copy
                    </button>
                  </div>

                  {mode === 'edit' ? (
                    <>
                      <textarea
                        id={`brief-input-${section.key}`}
                        name={section.key}
                        aria-label={section.label}
                        className="textarea no-print"
                        rows={rows}
                        style={{
                          minHeight: 96,
                          background: 'var(--bg-input)',
                          color: 'var(--text-primary)',
                          fontSize: 14,
                          lineHeight: 1.65,
                          width: '100%',
                        }}
                        value={sectionValue}
                        onChange={(event) => handleChange(section.key, event.target.value)}
                        placeholder={`Write ${section.label.toLowerCase()}...`}
                      />
                      <div
                        className="print-only"
                        style={{
                          whiteSpace: 'pre-wrap',
                          fontSize: 13.5,
                          lineHeight: 1.65,
                          color: '#0e1116',
                          padding: '4px 0',
                        }}
                      >
                        {sectionValue || 'Not specified yet.'}
                      </div>
                    </>
                  ) : (
                    <div
                      style={{
                        whiteSpace: 'pre-wrap',
                        fontSize: 14.5,
                        lineHeight: 1.72,
                        color: sectionValue ? 'var(--text-primary)' : 'var(--text-muted)',
                        padding: '6px 0',
                      }}
                    >
                      {sectionValue || 'Not specified yet.'}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </article>
      </div>

      <style>{`
        .print-only {
          display: none;
        }
        @keyframes briefSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .is-spinning {
          animation: briefSpin 0.9s linear infinite;
        }
        @media (max-width: 900px) {
          .brief-studio-grid {
            grid-template-columns: 1fr !important;
          }
          .brief-studio-grid > nav {
            position: static !important;
            display: none !important;
          }
        }
        @media print {
          .no-print {
            display: none !important;
          }
          .print-only {
            display: block !important;
          }
          .brief-studio-grid {
            display: block !important;
          }
          .brief-paper {
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>
    </AppShell>
  );
}
