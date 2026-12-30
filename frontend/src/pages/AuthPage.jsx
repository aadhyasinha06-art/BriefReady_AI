import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../components/ui';
import { useApp } from '../context/AppContext';

function computePasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  const labels = ['Too short', 'Weak', 'Fair', 'Strong', 'Excellent'];
  const colors = [
    'var(--status-missing)',
    'var(--status-missing)',
    'var(--status-unclear)',
    'var(--accent-cyan)',
    'var(--status-success)',
  ];
  return { score, label: pw ? labels[score] : 'Enter password', color: colors[score] };
}

export default function AuthPage({ mode = 'login' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register } = useApp();

  const redirectTo = location.state?.from?.pathname || '/app/dashboard';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const strength = useMemo(() => computePasswordStrength(password), [password]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSuccess('');

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      setError('Self-service email password reset is not configured on this backend. Please contact your workspace administrator or create a new account.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await register({ fullName: name.trim(), email: email.trim(), password });
        setSuccess('Account created! Entering BriefReady 2.0…');
      } else {
        await login({ email: email.trim(), password });
        setSuccess('Authenticated! Entering BriefReady 2.0…');
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'signup'
      ? 'Create your BriefReady account'
      : mode === 'forgot'
        ? 'Account recovery'
        : 'Sign in to BriefReady 2.0';

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        background: 'var(--bg-canvas)',
      }}
    >
      {/* Left Command Identity Pane */}
      <div
        style={{
          padding: 'clamp(36px, 6vw, 68px)',
          background: 'radial-gradient(circle at 18% 22%, rgba(139,92,246,0.18), transparent 46%), radial-gradient(circle at 82% 84%, rgba(34,211,238,0.12), transparent 42%), var(--bg-sidebar)',
          borderRight: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 32,
        }}
      >
        <div>
          <Link to="/"><BrandMark /></Link>
          <div className="kicker" style={{ marginTop: 48, color: 'var(--accent-primary)' }}>
            BRIEFREADY 2.0 // AI COMMAND CENTER
          </div>
          <h1
            style={{
              fontSize: 'clamp(2rem, 3.8vw, 3.1rem)',
              fontWeight: 700,
              letterSpacing: '-0.035em',
              lineHeight: 1.08,
              marginTop: 14,
              color: 'var(--text-primary)',
            }}
          >
            Turn vague client requests into build-ready specs.
          </h1>
          <p style={{ marginTop: 16, fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, maxWidth: 460 }}>
            Real-time requirement intelligence across 7 Aadhya analysis modules, 13-section structured specifications, persistent roadmaps, deliverables, and client clarifications.
          </p>
        </div>

        <div
          style={{
            padding: 14,
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--accent-primary-border)',
            background: 'var(--accent-primary-soft)',
            fontSize: 12.5,
            color: 'var(--text-secondary)',
            display: 'flex',
            gap: 10,
          }}
        >
          <ShieldCheck size={16} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong style={{ color: 'var(--text-primary)' }}>Backend-Verified Authentication.</strong> Passwords are hashed with salted scrypt and stored exclusively in SQLite. Session tokens are SHA-256 hashed server-side.
          </span>
        </div>
      </div>

      {/* Right Auth Form Pane */}
      <div style={{ padding: 'clamp(36px, 6vw, 68px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            width: 'min(440px, 100%)',
            padding: 'clamp(24px, 4vw, 34px)',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <Link to="/" className="mono-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 18 }}>
            <ArrowLeft size={13} /> Back to landing
          </Link>

          <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {mode === 'signup'
              ? 'Register with your email to access and manage projects securely.'
              : mode === 'forgot'
                ? 'Password recovery details for your BriefReady server.'
                : 'Sign in with your registered email and password.'}
          </p>

          <form onSubmit={handleSubmit} style={{ marginTop: 22, display: 'flex', flexDirection: 'column', gap: 15 }} noValidate>
            {mode === 'signup' && (
              <div className="field">
                <label className="field-label" htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  type="text"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  autoComplete="name"
                  required
                />
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="auth-email">Work email</label>
              <input
                id="auth-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
                required
              />
            </div>

            {mode !== 'forgot' && (
              <div className="field">
                <label className="field-label" htmlFor="auth-pw">
                  <span>Password</span>
                  {mode === 'login' && (
                    <Link to="/forgot-password" style={{ color: 'var(--accent-cyan)', fontWeight: 500, fontSize: 11.5 }}>
                      Forgot password?
                    </Link>
                  )}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="auth-pw"
                    type={showPw ? 'text' : 'password'}
                    className="input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter at least 6 characters"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    style={{ paddingRight: 42 }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      padding: 4,
                    }}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {mode === 'signup' && password && (
                  <div style={{ marginTop: 4 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                      {[1, 2, 3, 4].map((lvl) => (
                        <span
                          key={lvl}
                          style={{
                            height: 4,
                            borderRadius: 99,
                            background: lvl <= strength.score ? strength.color : 'var(--border-default)',
                            transition: 'background 0.2s ease',
                          }}
                        />
                      ))}
                    </div>
                    <div className="mono-meta" style={{ marginTop: 4, color: strength.color }}>
                      Strength: {strength.label}
                    </div>
                  </div>
                )}
              </div>
            )}

            {mode === 'signup' && (
              <div className="field">
                <label className="field-label" htmlFor="auth-cpw">Confirm password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="auth-cpw"
                    type={showConfirmPw ? 'text' : 'password'}
                    className="input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    style={{ paddingRight: 42 }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((s) => !s)}
                    aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      padding: 4,
                    }}
                  >
                    {showConfirmPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                style={{
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                  border: '1px solid var(--status-missing-border)',
                  background: 'var(--status-missing-bg)',
                  color: 'var(--status-missing)',
                  fontSize: 13,
                }}
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                style={{
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                  border: '1px solid var(--status-success-border)',
                  background: 'var(--status-success-bg)',
                  color: 'var(--status-success)',
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <CheckCircle2 size={15} /> {success}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={submitting}
              style={{
                marginTop: 4,
                background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                borderColor: 'var(--accent-primary)',
                color: '#f8fafc',
              }}
            >
              {submitting && <Loader2 size={15} className="is-spinning" />}
              <span>
                {submitting
                  ? 'Authenticating…'
                  : mode === 'signup'
                    ? 'Create Account'
                    : mode === 'forgot'
                      ? 'Check Recovery Options'
                      : 'Sign In'}
              </span>
              {!submitting && <ArrowRight size={15} />}
            </button>
          </form>

          <div style={{ marginTop: 22, fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center' }}>
            {mode === 'login' ? (
              <>
                New to BriefReady?{' '}
                <Link to="/register" style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>Create account</Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link to="/login" style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>Sign in</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
