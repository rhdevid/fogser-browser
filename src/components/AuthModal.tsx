import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import type { AuthProvider, AuthUser } from '../types/browser';
import { FogserLogo } from './FogserLogo';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSignIn: (user: AuthUser) => void;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.5-5.5 3.5-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 2.9 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
      <path d="M12 2C6.475 2 2 6.475 2 12a9.994 9.994 0 0 0 6.838 9.488c.5.087.687-.213.687-.476 0-.237-.013-1.024-.013-1.862-2.512.463-3.162-.612-3.362-1.175-.113-.288-.6-1.175-1.025-1.413-.35-.187-.85-.65-.013-.662.788-.013 1.35.725 1.538 1.025.9 1.512 2.338 1.087 2.912.825.088-.65.35-1.087.638-1.337-2.225-.25-4.55-1.113-4.55-4.938 0-1.088.387-1.987 1.025-2.688-.1-.25-.45-1.275.1-2.65 0 0 .837-.262 2.75 1.026a9.28 9.28 0 0 1 2.5-.338c.85 0 1.7.112 2.5.337 1.912-1.3 2.75-1.024 2.75-1.024.55 1.375.2 2.4.1 2.65.637.7 1.025 1.587 1.025 2.687 0 3.838-2.337 4.688-4.562 4.938.362.312.675.912.675 1.85 0 1.337-.013 2.412-.013 2.75 0 .262.188.574.688.474A10.016 10.016 0 0 0 22 12c0-5.525-4.475-10-10-10z" />
    </svg>
  );
}

export function AuthModal({ open, onClose, onSignIn }: AuthModalProps) {
  const [step, setStep] = useState<'main' | 'google' | 'github'>('main');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStep('main');
      setMode('signin');
      setName('');
      setEmail('');
      setPassword('');
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const completeProviderSignIn = (provider: AuthProvider, rawName: string, rawEmail: string) => {
    const cleanEmail = rawEmail.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    const derivedName =
      rawName.trim() ||
      cleanEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

    onSignIn({
      name: derivedName,
      email: cleanEmail,
      provider,
      signedInAt: Date.now(),
    });
    onClose();
  };

  const handleEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }
    completeProviderSignIn('email', mode === 'signup' ? name : '', email);
  };

  const handleSocialSubmit = (e: FormEvent, provider: 'google' | 'github') => {
    e.preventDefault();
    setError(null);
    completeProviderSignIn(provider, name, email);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-[410px] rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            {step !== 'main' && (
              <button
                type="button"
                onClick={() => {
                  setStep('main');
                  setError(null);
                }}
                aria-label="Back to sign-in options"
                className="w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <FogserLogo className="w-5 h-5 text-[var(--text-primary)]" />
            <div>
              <h2 id="auth-modal-title" className="text-[16px] font-semibold text-[var(--text-primary)] leading-tight">
                {step === 'google'
                  ? 'Continue with Google'
                  : step === 'github'
                  ? 'Continue with GitHub'
                  : mode === 'signin'
                  ? 'Sign in to Fogser'
                  : 'Create Fogser account'}
              </h2>
              <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                Frontend preview · Stored locally in this browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="w-8 h-8 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 'main' ? (
          <div className="space-y-4">
            {/* Social provider buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setName('');
                  setEmail('');
                  setError(null);
                  setStep('google');
                }}
                className="w-full h-10 px-4 rounded-[8px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-hairline)] text-[13px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <GoogleIcon />
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setName('');
                  setEmail('');
                  setError(null);
                  setStep('github');
                }}
                className="w-full h-10 px-4 rounded-[8px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-hairline)] text-[13px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <GitHubIcon />
                <span>Continue with GitHub</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-[var(--border-hairline)]" />
              <span className="text-[11.5px] text-[var(--text-muted)]">or continue with email</span>
              <div className="flex-1 h-px bg-[var(--border-hairline)]" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'signup' && (
                <label className="block">
                  <span className="block text-[12px] text-[var(--text-muted)] mb-1">Display name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex"
                    className="w-full h-9 px-3 rounded-[8px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
              )}

              <label className="block">
                <span className="block text-[12px] text-[var(--text-muted)] mb-1">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full h-9 px-3 rounded-[8px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] text-[var(--text-muted)] mb-1">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full h-9 px-3 rounded-[8px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              {error && <p className="text-[12px] text-red-600 dark:text-red-400">{error}</p>}

              <button
                type="submit"
                className="w-full h-10 rounded-[8px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {mode === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <div className="text-center text-[12px] text-[var(--text-muted)] pt-1">
              {mode === 'signin' ? (
                <>
                  New to Fogser?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                    className="text-[var(--text-primary)] hover:underline font-medium cursor-pointer"
                  >
                    Create account
                  </button>
                </>
              ) : (
                <>
                  Already have a local profile?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setError(null);
                    }}
                    className="text-[var(--text-primary)] hover:underline font-medium cursor-pointer"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => handleSocialSubmit(e, step)}
            className="space-y-3.5"
          >
            <p className="text-[12.5px] text-[var(--text-muted)] leading-relaxed">
              Enter the {step === 'google' ? 'Google' : 'GitHub'} account details to link locally in this frontend preview.
            </p>
            <label className="block">
              <span className="block text-[12px] text-[var(--text-muted)] mb-1">
                {step === 'github' ? 'GitHub name or username' : 'Full name'}
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={step === 'github' ? 'fogser-user' : 'Alex'}
                className="w-full h-9 px-3 rounded-[8px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </label>
            <label className="block">
              <span className="block text-[12px] text-[var(--text-muted)] mb-1">Email address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={step === 'google' ? 'name@gmail.com' : 'name@github.com'}
                required
                className="w-full h-9 px-3 rounded-[8px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </label>
            {error && <p className="text-[12px] text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="submit"
              className="w-full h-10 rounded-[8px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[13px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {step === 'google' ? <GoogleIcon /> : <GitHubIcon />}
              <span>Confirm {step === 'google' ? 'Google' : 'GitHub'} sign-in</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
