import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, MicOff, Send, ShieldCheck } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { voiceService } from '../services/voiceService';
import { useApp } from '../context/AppContext';

export default function VoiceAssistantPage() {
  const navigate = useNavigate();
  const { projects, primaryProjectId, toggleTheme, pushToast } = useApp();

  const [voice, setVoice] = useState(() => voiceService.getState());
  const [interim, setInterim] = useState('');
  const [textInput, setTextInput] = useState('');
  const [stateLabel, setStateLabel] = useState('IDLE');
  const [messages, setMessages] = useState([
    {
      id: 'init',
      role: 'system',
      text: 'Acoustic Command Deck initialized. Voice engine is ready by default; microphone permission is requested only when you click Listen.',
    },
  ]);

  useEffect(() => {
    const unsub = voiceService.subscribe((next) => {
      setVoice(next);
      setStateLabel(next.listening ? 'LISTENING' : 'IDLE');
    });
    if (!voiceService.getState().initialized) voiceService.prepare();
    return () => {
      unsub();
      voiceService.stop();
    };
  }, []);

  const execute = (raw) => {
    const text = raw.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text }]);
    setStateLabel('PROCESSING');

    const lower = text.toLowerCase();
    setTimeout(() => {
      let reply = `Recorded: "${text}". Backend AI reasoning will connect in the next milestone.`;
      if (lower.includes('dashboard')) { reply = 'Navigating to Command Center.'; setTimeout(() => navigate('/app/dashboard'), 500); }
      else if (lower.includes('brief')) { reply = 'Opening Brief Studio.'; if (primaryProjectId) setTimeout(() => navigate(`/app/brief/${primaryProjectId}`), 500); }
      else if (lower.includes('question') || lower.includes('clarif')) { reply = 'Opening Clarification Center.'; if (primaryProjectId) setTimeout(() => navigate(`/app/questions/${primaryProjectId}`), 500); }
      else if (lower.includes('theme')) { toggleTheme(); reply = 'Theme mode switched.'; }
      else if (lower.includes('status') || lower.includes('project')) { reply = `${projects.length} projects currently active in demo session.`; }

      setMessages((prev) => [...prev, { id: `s-${Date.now()}`, role: 'system', text: reply }]);
      setStateLabel('RESPONDING');
      setTimeout(() => setStateLabel(voiceService.getState().listening ? 'LISTENING' : 'IDLE'), 1000);
    }, 320);
  };

  const toggleMic = () => {
    if (voice.listening) { voiceService.stop(); setInterim(''); return; }
    voiceService.start({
      onTranscript: (t) => execute(t),
      onInterim: (t) => setInterim(t),
      onCommand: (cmd) => { if (cmd === 'analyze' && primaryProjectId) navigate(`/app/analysis/${primaryProjectId}/run`); },
      onError: (err) => pushToast(err, 'warning'),
    });
  };

  const disabled = !voice.supported || voice.permission === 'denied';

  return (
    <AppShell>
      <div className="masthead">
        <div>
          <span className="kicker">09 / AI Voice Assistant</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>Acoustic Command Deck</h1>
          <p className="page-subtitle">Direct voice interaction with concentric signal visualizer and always-on text terminal fallback.</p>
        </div>
        <span className={`badge ${voice.permission === 'denied' || !voice.supported ? 'badge-unclear' : 'badge-success'}`}>
          <ShieldCheck size={12} /> {voiceService.getDiagnosticDetail()}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 20 }}>
        {/* Left Concentric Acoustic Visualizer */}
        <section className="panel" style={{ padding: '44px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26, minHeight: 420 }}>
          <div style={{ position: 'relative', width: 220, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {[220, 174, 130].map((sz, i) => (
              <span
                key={sz}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  width: sz,
                  height: sz,
                  borderRadius: '50%',
                  border: `1px solid ${voice.listening ? 'var(--accent-cyan)' : 'var(--border-default)'}`,
                  opacity: voice.listening ? 0.25 + i * 0.22 : 0.35,
                  animation: voice.listening ? `rbPing ${1.4 + i * 0.35}s ease-in-out infinite` : 'none',
                }}
              />
            ))}
            <button
              type="button"
              onClick={toggleMic}
              disabled={disabled}
              aria-label={voice.listening ? 'Stop listening' : 'Start listening'}
              style={{
                position: 'relative',
                zIndex: 2,
                width: 82,
                height: 82,
                borderRadius: '50%',
                border: `2px solid ${voice.listening ? 'var(--accent-cyan)' : 'var(--border-default)'}`,
                background: voice.listening ? 'var(--accent-cyan)' : 'var(--bg-canvas)',
                color: voice.listening ? '#04070c' : 'var(--accent-cyan)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: disabled ? 'not-allowed' : 'pointer',
              }}
            >
              {disabled ? <MicOff size={28} /> : <Mic size={28} />}
            </button>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div className="num-display" style={{ fontSize: 12, letterSpacing: '0.2em', color: 'var(--accent-cyan)' }}>
              {stateLabel}
            </div>
            <p style={{ marginTop: 8, fontSize: 13.5, color: 'var(--text-secondary)', minHeight: 20 }}>
              {interim ? `“${interim}”` : voice.error || 'Press mic to grant permission & speak, or type on the right.'}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
            {['Project status', 'Open brief studio', 'Clarifications', 'Switch theme'].map((cmd) => (
              <button key={cmd} type="button" className="btn btn-secondary btn-sm" onClick={() => execute(cmd)}>{cmd}</button>
            ))}
          </div>
        </section>

        {/* Right Transcript Terminal */}
        <section className="panel" style={{ display: 'flex', flexDirection: 'column', minHeight: 420 }}>
          <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-meta">TRANSCRIPT TERMINAL</span>
            <span className="demo-chip">Text Fallback</span>
          </div>

          <div style={{ flex: 1, padding: 18, display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 330, overflowY: 'auto' }}>
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: '10px 12px',
                  borderLeft: `2px solid ${m.role === 'user' ? 'var(--accent-cyan)' : 'var(--border-default)'}`,
                  background: m.role === 'user' ? 'var(--accent-cyan-soft)' : 'var(--bg-canvas)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  lineHeight: 1.55,
                }}
              >
                <div className="mono-meta" style={{ fontSize: 9, marginBottom: 3 }}>{m.role === 'user' ? 'OPERATOR' : 'BRIEFREADY'}</div>
                {m.text}
              </div>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); execute(textInput); setTextInput(''); }} style={{ display: 'flex', gap: 8, padding: 14, borderTop: '1px solid var(--border-subtle)' }}>
            <input className="input" value={textInput} onChange={(e) => setTextInput(e.target.value)} placeholder="Enter command…" />
            <button type="submit" className="btn btn-primary" aria-label="Send"><Send size={14} /></button>
          </form>
        </section>
      </div>

      <style>{`
        @keyframes rbPing {
          0%, 100% { transform: scale(0.95); opacity: 0.25; }
          50% { transform: scale(1.06); opacity: 0.72; }
        }
      `}</style>
    </AppShell>
  );
}
