import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import LandingNav from '../components/layout/LandingNav';
import { BrandMark, RingGauge } from '../components/ui';
import './landing.css';

const SAMPLES = [
  {
    id: 's1',
    type: 'confirmed',
    label: 'Confirmed Requirement',
    quote: 'verified suppliers can list bulk hardware',
    note: 'Explicit actor (verified supplier) and object (bulk hardware catalog). Ready for database & API modeling.',
  },
  {
    id: 's2',
    type: 'unclear',
    label: 'Unclear Scope',
    quote: 'Stripe payouts sometime after launch',
    note: 'Ambiguous release timing. Automatically routed to Clarification Question Q-101 to protect the MVP deadline.',
  },
  {
    id: 's3',
    type: 'unclear',
    label: 'Schedule Risk',
    quote: 'Timeline is ASAP',
    note: 'Urgency stated without a concrete calendar date or code-freeze milestone.',
  },
];

export default function LandingPage() {
  const [selected, setSelected] = useState('s1');
  const active = SAMPLES.find((s) => s.id === selected) || SAMPLES[0];

  return (
    <div className="rb-landing">
      <LandingNav />

      {/* Full-bleed Architectural Poster Hero */}
      <section className="rb-hero-grid">
        <div className="rb-hero-left">
          <span className="kicker">REQ-INTEL OS // v2.0</span>

          <h1 className="rb-hero-h1">
            Decode client ambiguity into{' '}
            <span className="hl">build-ready</span> precision.
          </h1>

          <p style={{ marginTop: 22, fontSize: 16, lineHeight: 1.65, color: 'var(--text-secondary)', maxWidth: 560 }}>
            BRIEFREADY is an AI-powered requirement intelligence environment that turns raw emails,
            call notes, and messy briefs into evidence-linked specifications, client questions, and
            execution roadmaps.
          </p>

          <div style={{ marginTop: 32, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Link to="/app/dashboard" className="btn btn-primary btn-lg">
              <span>Enter Command Center</span>
              <ArrowRight size={15} />
            </Link>
            <Link to="/app/projects/new" className="btn btn-secondary btn-lg">
              Create First Project
            </Link>
          </div>
        </div>

        {/* Interactive Quote-to-Signal Specimen */}
        <div className="rb-hero-right">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
            <span className="mono-meta">LIVE SPECIMEN · VANGUARD B2B</span>
            <span className="demo-chip">Demo Sample</span>
          </div>

          <div style={{ padding: 24, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
              <div>
                <div className="mono-meta">CLIENT INPUT EXCERPT</div>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>Select any highlighted phrase</div>
              </div>
              <RingGauge value={76} size={74} stroke={6} label="Clarity" />
            </div>

            <div style={{ padding: 18, border: '1px solid var(--border-default)', background: 'var(--bg-canvas)', fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.85, color: 'var(--text-secondary)' }}>
              “We need a platform where{' '}
              <button type="button" className={`rb-quote-chip confirmed ${selected === 's1' ? 'is-active' : ''}`} onClick={() => setSelected('s1')}>
                verified suppliers can list bulk hardware
              </button>
              , receive RFQ quotes, and negotiate pricing. Needs{' '}
              <button type="button" className={`rb-quote-chip unclear ${selected === 's2' ? 'is-active' : ''}`} onClick={() => setSelected('s2')}>
                Stripe payouts sometime after launch
              </button>
              .{' '}
              <button type="button" className={`rb-quote-chip unclear ${selected === 's3' ? 'is-active' : ''}`} onClick={() => setSelected('s3')}>
                Timeline is ASAP
              </button>
              .”
            </div>

            <div style={{ padding: 16, border: `1px solid ${active.type === 'confirmed' ? 'var(--status-confirmed-border)' : 'var(--status-unclear-border)'}`, background: active.type === 'confirmed' ? 'var(--status-confirmed-bg)' : 'var(--status-unclear-bg)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <strong style={{ fontSize: 13 }}>{active.label}</strong>
                <span className={`badge badge-${active.type}`}>{active.type}</span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{active.note}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Telemetry Strip */}
      <div className="rb-ticker">
        {[
          { k: 'WORKSPACE ARCHITECTURE', v: '14 Dedicated Routes' },
          { k: 'TAXONOMY ENGINE', v: 'Confirmed / Unclear / Missing' },
          { k: 'APPEARANCE SYSTEM', v: '8 Accents · 7 Fonts · Live' },
          { k: 'VOICE READINESS', v: 'Prepared On Launch' },
        ].map((t) => (
          <div key={t.k} className="rb-ticker-cell">
            <span className="mono-meta" style={{ fontSize: 9.5 }}>{t.k}</span>
            <strong style={{ fontSize: 14, marginTop: 2 }}>{t.v}</strong>
          </div>
        ))}
      </div>

      {/* Problem vs Rebirth Contrast Ledger */}
      <section className="rb-band">
        <div className="rb-band-inner">
          <span className="kicker">01 / Operational Thesis</span>
          <h2 style={{ fontSize: 'clamp(1.7rem, 3.2vw, 2.5rem)', fontWeight: 700, letterSpacing: '-0.03em', marginTop: 10, maxWidth: 720 }}>
            Ambiguity is the most expensive bug in software delivery.
          </h2>

          <div className="hairline-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', marginTop: 32 }}>
            <div className="hairline-cell">
              <span className="badge badge-missing">Unstructured Intake</span>
              <h3 style={{ fontSize: 18, marginTop: 14 }}>Guesswork & Scope Drift</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.65 }}>
                Vague phrases like “modern,” “ASAP,” or “maybe add AI later” turn straight into sprint tickets.
                Engineering absorbs hidden complexity weeks after kickoff.
              </p>
            </div>
            <div className="hairline-cell">
              <span className="badge badge-confirmed">BriefReady Protocol</span>
              <h3 style={{ fontSize: 18, marginTop: 14 }}>Evidence-Linked Clarity</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.65 }}>
                Every requirement traces back to its exact client quote. Unclear statements spawn targeted
                clarification questions before a single estimate is promised.
              </p>
            </div>
            <div className="hairline-cell">
              <span className="badge badge-success">Execution Ready</span>
              <h3 style={{ fontSize: 18, marginTop: 14 }}>Brief to Roadmap Sync</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.65 }}>
                Finalize a 13-section printable specification and manage milestone tasks in dedicated,
                distraction-free workspaces.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Index (Direct links to real independent routes) */}
      <section className="rb-band" style={{ background: 'var(--bg-surface)' }}>
        <div className="rb-band-inner">
          <span className="kicker">02 / Multi-Page Studio Index</span>
          <div className="ledger" style={{ marginTop: 24 }}>
            {[
              { idx: '01', name: 'Command Center', desc: 'Flight director overview with clarity metrics, health strip, and live alerts.', to: '/app/dashboard' },
              { idx: '02', name: 'Intelligence Analysis', desc: '3-pane evidence inspector separating Confirmed, Unclear, and Missing scope.', to: '/app/analysis/prj-vanguard' },
              { idx: '03', name: 'Brief Studio', desc: 'Typeset 13-section document editor with chapter outline and PDF export.', to: '/app/brief/prj-vanguard' },
              { idx: '04', name: 'Clarification Center', desc: 'Numbered client question queue with resolve tracking and batch copy.', to: '/app/questions/prj-vanguard' },
              { idx: '05', name: 'Development Roadmap', desc: 'Milestone timeline ledger with dependencies and full task CRUD.', to: '/app/roadmap/prj-vanguard' },
              { idx: '06', name: 'AI Voice Assistant', desc: 'Acoustic command deck with concentric visualizer and text fallback.', to: '/app/assistant' },
              { idx: '07', name: 'Appearance & Settings', desc: 'Global Dark/Light/System themes, 8 accents, 7 fonts, and layout density.', to: '/app/settings' },
            ].map((row) => (
              <Link key={row.idx} to={row.to} className="ledger-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 18, minWidth: 240, flex: '1 1 300px' }}>
                  <span className="num-display" style={{ fontSize: 13, color: 'var(--accent-cyan)', minWidth: 24 }}>{row.idx}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{row.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{row.desc}</div>
                  </div>
                </div>
                <span className="mono-meta" style={{ color: 'var(--accent-cyan)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  OPEN <ArrowUpRight size={14} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <footer style={{ padding: '28px clamp(20px, 5vw, 60px)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14, fontSize: 12 }}>
        <BrandMark />
        <span className="mono-meta">THINK BEYOND. BUILD WITHOUT LIMITS.</span>
        <Link to="/app/dashboard" className="btn btn-primary btn-sm">Launch App <ArrowRight size={13} /></Link>
      </footer>
    </div>
  );
}
