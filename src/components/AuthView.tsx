import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Info, Lock, Mail, RefreshCw, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthViewProps {
  initialMode?: 'login' | 'register';
  onBack: () => void;
}

export function AuthView({ initialMode = 'login', onBack }: AuthViewProps) {
  const {
    user,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendResetEmail,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showProviderHelp, setShowProviderHelp] = useState(false);

  const handleError = (err: unknown) => {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : 'Authentication failed.';
    if (code === 'auth/operation-not-allowed') {
      setShowProviderHelp(true);
      setError('Email/Password sign-in is not enabled yet in Firebase Console. Use Google Sign-In below or enable Email/Password in Firebase Authentication.');
      return;
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      setError('Invalid email or password. Please check your credentials or reset your password.');
      return;
    }
    if (code === 'auth/email-already-in-use') {
      setError('An account with this email already exists. Please sign in instead.');
      return;
    }
    if (code === 'auth/popup-closed-by-user') {
      setError('Google sign-in window was closed before completing.');
      return;
    }
    setError(msg);
  };

  // Verified email gate for freshly registered Email/Password accounts
  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#070B16] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-7 space-y-5">
          <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-400">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <h1 className="font-display text-xl font-bold text-slate-950 dark:text-white">Verify Your Email Address</h1>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            We sent a verification link to <span className="font-semibold text-slate-900 dark:text-white">{user.email}</span>. Click the link in your inbox, then press the button below to enter your workspace.
          </p>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          {notice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}

          <div className="space-y-3">
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setError('');
                try {
                  const verified = await refreshAuthUser();
                  if (!verified) {
                    setError('Email is not verified yet. Please click the verification link in your inbox first.');
                  }
                } catch (err) {
                  handleError(err);
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className="w-4 h-4" />
              I&apos;ve Verified — Continue to EDUVERSE
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setError('');
                try {
                  await resendVerificationEmail();
                  setNotice('Verification email resent.');
                } catch (err) {
                  handleError(err);
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium cursor-pointer"
            >
              Resend Verification Email
            </button>

            <button
              type="button"
              onClick={logout}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Sign out and use another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'register') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        await registerWithEmail(email, password, displayName);
        setNotice('Account created. Check your inbox for the verification email.');
      } else {
        await sendResetEmail(email);
        setNotice('Password reset instructions sent to your email address.');
      }
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B16] flex flex-col justify-center p-6">
      <div className="max-w-md w-full mx-auto space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to EDUVERSE AI
        </button>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-7 space-y-6">
          <div>
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">EDUVERSE AI · VELTRIX-AETHER</p>
            <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white mt-1">
              {mode === 'login'
                ? 'Welcome back'
                : mode === 'register'
                  ? 'Create your student account'
                  : 'Reset your password'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {mode === 'reset'
                ? 'Enter your email and we will send a secure reset link.'
                : 'Access your AI Tutor, documents, notes, planner, and global opportunities.'}
            </p>
          </div>

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  setError('');
                  setLoading(true);
                  try {
                    await signInWithGoogle();
                  } catch (err) {
                    handleError(err);
                  } finally {
                    setLoading(false);
                  }
                }}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] hover:border-indigo-500/60 text-slate-900 dark:text-white text-sm font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="px-3 text-xs text-slate-400">or with email</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ayesha Khan"
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            {notice && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                {notice}
              </div>
            )}

            {showProviderHelp && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                <p className="font-medium flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" /> Enable Email/Password in Firebase Console
                </p>
                <p>
                  Open Firebase Console → Authentication → Sign-in method → Enable Email/Password, or click &ldquo;Continue with Google&rdquo; above immediately.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Send Reset Email'}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
            {mode === 'login' ? (
              <>
                <button type="button" onClick={() => setMode('register')} className="hover:text-indigo-500 cursor-pointer">
                  Need an account? Sign up
                </button>
                <button type="button" onClick={() => setMode('reset')} className="hover:text-indigo-500 cursor-pointer">
                  Forgot password?
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setMode('login')} className="hover:text-indigo-500 cursor-pointer">
                Already have an account? Sign in
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
