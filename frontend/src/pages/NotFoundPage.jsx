import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { BrandMark } from '../components/ui';

export default function NotFoundPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: 'var(--bg-canvas)',
        textAlign: 'center',
      }}
    >
      <div style={{ maxWidth: 460, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <BrandMark />
        <Compass size={42} style={{ color: 'var(--accent-cyan)', marginTop: 12 }} />
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 42, fontWeight: 800 }}>404</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>
          The workspace route you requested does not exist in BriefReady.
        </p>
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <Link to="/app/dashboard" className="btn btn-primary">
            <ArrowLeft size={14} /> Go to Command Center
          </Link>
          <Link to="/" className="btn btn-secondary">
            Landing Page
          </Link>
        </div>
      </div>
    </div>
  );
}
