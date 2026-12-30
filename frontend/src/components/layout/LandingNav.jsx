import { Link } from 'react-router-dom';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { BrandMark } from '../ui';
import { useApp } from '../../context/AppContext';
import './shell.css';

export default function LandingNav() {
  const { resolvedTheme, toggleTheme } = useApp();

  return (
    <header className="rb-landing-head">
      <Link to="/" aria-label="BriefReady Home">
        <BrandMark />
      </Link>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          className="btn-icon"
          onClick={toggleTheme}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <Link to="/login" className="btn btn-secondary btn-sm rb-hide-mobile">
          Sign In
        </Link>

        <Link to="/app/dashboard" className="btn btn-primary btn-sm">
          <span>Launch App</span>
          <ArrowRight size={13} />
        </Link>
      </div>
    </header>
  );
}
