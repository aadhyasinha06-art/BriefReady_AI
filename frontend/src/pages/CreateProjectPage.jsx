import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, Sparkles, Trash2 } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import VoiceButton from '../components/voice/VoiceButton';
import { REQUIREMENT_TEMPLATES } from '../data/fixtures';
import { useApp } from '../context/AppContext';

export default function CreateProjectPage() {
  const navigate = useNavigate();
  const { createProject, pushToast } = useApp();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Web Application');
  const [description, setDescription] = useState('');
  const [rawClientMessage, setRawClientMessage] = useState('');
  const [techPreferences, setTechPreferences] = useState('');
  const [objectives, setObjectives] = useState('');
  const [additionalContext, setAdditionalContext] = useState('');
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    const onUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  const applyTemplate = (tpl) => {
    setName(tpl.name);
    setCategory(tpl.category);
    setRawClientMessage(tpl.clientText);
    setDescription(`Structured discovery workspace for ${tpl.name}.`);
    setErrors({});
    setDirty(true);
    pushToast(`Loaded template: ${tpl.name}`, 'info');
  };

  const handleSave = (shouldRun) => {
    if (submittingRef.current) return;
    const next = {};
    if (name.trim().length < 3) next.name = 'Minimum 3 characters required.';
    if (rawClientMessage.trim().length < 20) next.rawClientMessage = 'Provide at least 20 characters of client requirements.';
    setErrors(next);
    if (Object.keys(next).length) return;

    submittingRef.current = true;
    setSubmitting(true);
    const created = createProject({ name, category, description, rawClientMessage, techPreferences, objectives, additionalContext });
    setDirty(false);
    if (shouldRun) navigate(`/app/analysis/${created.id}/run`);
    else { pushToast(`Draft saved: ${created.name}`, 'success'); navigate(`/app/projects/${created.id}`); }
  };

  return (
    <AppShell>
      <div className="masthead">
        <div>
          <span className="kicker">03 / Create Project</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>Client Request Authoring Desk</h1>
          <p className="page-subtitle">Capture long client emails, call transcripts, or dictate directly with voice.</p>
        </div>
        {dirty && <span className="badge badge-unclear">Unsaved Draft</span>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, alignItems: 'start' }}>
        {/* Left Full Composer */}
        <section className="panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
            <div className="field">
              <label className="field-label" htmlFor="c-name">Project Name *</label>
              <input id="c-name" className="input" value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} placeholder="e.g. Atlas Fleet Portal" />
              {errors.name && <span className="field-error">{errors.name}</span>}
            </div>
            <div className="field">
              <label className="field-label" htmlFor="c-cat">Category</label>
              <select id="c-cat" className="select" value={category} onChange={(e) => { setCategory(e.target.value); setDirty(true); }}>
                <option>Web Application</option>
                <option>Mobile & Web</option>
                <option>AI Platform</option>
                <option>Internal Tool</option>
                <option>E-Commerce</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="c-raw">
              <span>Verbatim Client Request *</span>
              <span>{rawClientMessage.length} CHARS</span>
            </label>
            <textarea
              id="c-raw"
              className="textarea"
              style={{ minHeight: 280, fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.7 }}
              value={rawClientMessage}
              onChange={(e) => { setRawClientMessage(e.target.value); setDirty(true); }}
              placeholder="Paste raw client message or dictate via microphone…"
            />
            {errors.rawClientMessage && <span className="field-error">{errors.rawClientMessage}</span>}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
              <VoiceButton
                onTranscript={(t) => { setRawClientMessage((p) => (p.trimEnd() ? `${p.trimEnd()} ${t}` : t)); setDirty(true); }}
                onCommand={(cmd) => { if (cmd === 'analyze') handleSave(true); if (cmd === 'clear') setRawClientMessage(''); }}
              />
              <span className="mono-meta" style={{ fontSize: 10 }}>Commands: “analyze request” · “clear input”</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
            <button type="button" className="btn btn-ghost" onClick={() => { setName(''); setRawClientMessage(''); setDescription(''); setDirty(false); }}>
              <Trash2 size={14} /> Clear
            </button>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => handleSave(false)}>
                <Save size={14} /> Save Draft
              </button>
              <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => handleSave(true)}>
                <Sparkles size={14} /> {submitting ? 'Starting…' : 'Create & Analyze'}
              </button>
            </div>
          </div>
        </section>

        {/* Right Template & Context Rail */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="panel" style={{ padding: 20 }}>
            <div className="mono-meta" style={{ marginBottom: 10 }}>EXAMPLE TEMPLATES</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {REQUIREMENT_TEMPLATES.map((tpl) => (
                <button key={tpl.id} type="button" className="btn btn-secondary btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => applyTemplate(tpl)}>
                  <span>{tpl.name}</span>
                  <span className="mono-meta" style={{ fontSize: 9.5 }}>{tpl.category}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="mono-meta">OPTIONAL PARAMETERS</div>
            <div className="field">
              <label className="field-label">Short Description</label>
              <textarea className="textarea" style={{ minHeight: 70 }} value={description} onChange={(e) => { setDescription(e.target.value); setDirty(true); }} />
            </div>
            <div className="field">
              <label className="field-label">Objectives</label>
              <input className="input" value={objectives} onChange={(e) => { setObjectives(e.target.value); setDirty(true); }} />
            </div>
            <div className="field">
              <label className="field-label">Tech Preferences</label>
              <input className="input" value={techPreferences} onChange={(e) => { setTechPreferences(e.target.value); setDirty(true); }} placeholder="React, FastAPI, PostgreSQL" />
            </div>
            <div className="field">
              <label className="field-label">Constraints / Deadline</label>
              <input className="input" value={additionalContext} onChange={(e) => { setAdditionalContext(e.target.value); setDirty(true); }} />
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
