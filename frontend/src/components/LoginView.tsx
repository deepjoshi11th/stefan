import { useRef, useState, type FormEvent, type MouseEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowLeft } from 'lucide-react';
import type { AppRoute, ToastVariant } from '../types/api';
import type { TypedSupabaseClient } from '../lib/supabase';
import { prefersReducedMotion } from '../lib/format';

type AuthMode = 'signin' | 'signup' | 'magic';

interface LoginViewProps {
  supabase: TypedSupabaseClient | null;
  configured: boolean;
  onNavigate: (path: AppRoute) => void;
  onToast: (message: string, variant?: ToastVariant) => void;
}

export function LoginView({ supabase, configured, onNavigate, onToast }: LoginViewProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useGSAP(
    () => {
      if (prefersReducedMotion() || !shellRef.current) return;
      gsap.fromTo(
        shellRef.current,
        { y: 20, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.42, ease: 'power3.out', clearProps: 'transform' }
      );
    },
    { scope: shellRef }
  );

  const switchMode = (mode: AuthMode) => {
    setAuthMode(mode);
    setErrorMsg('');
  };

  const handleBackClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate('/');
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) return;
    onToast('', 'info');
    setErrorMsg('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (error) {
      setErrorMsg(error.message);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase) return;
    setErrorMsg('');

    const cleanEmail = email.trim();
    const cleanName = displayName.trim();

    if (!cleanEmail) {
      setErrorMsg('Enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (error) throw error;
        onToast(`Magic sign-in link sent to ${cleanEmail}. Check your inbox.`, 'success');
      } else if (authMode === 'signup') {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: cleanName || cleanEmail.split('@')[0] },
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (error) throw error;
        if (!data.session) {
          onToast(`Account created. Confirm the link sent to ${cleanEmail} to sign in.`, 'success');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="login-page">
      <div ref={shellRef} className="login-shell">
        <a href="/" onClick={handleBackClick} className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to table</span>
        </a>

        <div className="panel auth-card">
          <div className="auth-card-head">
            <span className="guj auth-brand-mini">રમો</span>
            <h1>Sign in to play</h1>
            <p className="muted">Create a private room or join your friends with a code.</p>
          </div>

          {!configured ? (
            <p className="form-error" role="status">
              Sign-in is temporarily unavailable while configuration is offline.
            </p>
          ) : null}

          <button
            type="button"
            className="btn btn-oauth btn-full"
            disabled={!configured}
            onClick={handleGoogleSignIn}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="divider">
            <span>or with email</span>
          </div>

          <div className="tabs" role="tablist" aria-label="Email authentication mode">
            <button
              type="button"
              className={`tab${authMode === 'signin' ? ' active' : ''}`}
              role="tab"
              aria-selected={authMode === 'signin'}
              onClick={() => switchMode('signin')}
            >
              Sign in
            </button>
            <button
              type="button"
              className={`tab${authMode === 'signup' ? ' active' : ''}`}
              role="tab"
              aria-selected={authMode === 'signup'}
              onClick={() => switchMode('signup')}
            >
              Create account
            </button>
            <button
              type="button"
              className={`tab${authMode === 'magic' ? ' active' : ''}`}
              role="tab"
              aria-selected={authMode === 'magic'}
              onClick={() => switchMode('magic')}
            >
              Magic link
            </button>
          </div>

          <form className="stack-form" onSubmit={handleSubmit} noValidate>
            {authMode === 'signup' ? (
              <div className="field">
                <label htmlFor="auth-display-name">Player name</label>
                <input
                  id="auth-display-name"
                  name="displayName"
                  type="text"
                  maxLength={40}
                  autoComplete="name"
                  placeholder="Alex…"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            ) : null}

            <div className="field">
              <label htmlFor="auth-email">Email address</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                required
                placeholder="alex@example.com…"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {authMode !== 'magic' ? (
              <div className="field">
                <label htmlFor="auth-password">Password</label>
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={6}
                  required
                  placeholder="At least 6 characters…"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            ) : null}

            {errorMsg ? (
              <p className="form-error" role="alert">
                {errorMsg}
              </p>
            ) : null}

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={!configured || submitting}
            >
              {authMode === 'signin'
                ? 'Sign in with email'
                : authMode === 'signup'
                  ? 'Create account'
                  : 'Send magic link'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
