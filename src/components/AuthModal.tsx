import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { LANGUAGES } from '../data/localization';
import { evaluatePasswordStrength } from '../lib/privacySafety';
import { useBikay } from '../context/BikayContext';
import type { LanguageCode } from '../types/marketplace';

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'bikay.vercel.app';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Double-check your details or tap "Forgot password?" below.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to the Sign In tab above.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a minute before trying again.';
    case 'auth/network-request-failed':
      return 'Network issue while connecting. Check your internet connection and retry.';
    case 'auth/unauthorized-domain':
      return `Sign-in is not enabled on "${host}" yet. Add "${host}" (e.g. bikay.vercel.app) under Firebase Console → Authentication → Settings → Authorized domains, then retry.`;
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
      return `Email redirect domain "${host}" needs to be listed under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google popup. Allow popups for this site or try again — automatic redirect will start.';
    case 'auth/account-exists-with-different-credential':
      return 'An account with this email already exists using Email & Password. Sign in with your email and password above.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled on this project. Use Continue with Google above, or enable Email/Password in Firebase Console.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact Support for assistance.';
    case 'auth/requires-recent-login':
      return 'Please sign out and sign back in to confirm this security change.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Unable to complete sign-in right now. Please try again.';
  }
}

/**
 * Friendly, high-clarity Login & Registration Modal:
 * - Instant 1-Click Google Sign-In / Join (with automatic redirect fallback if popups are blocked)
 * - Simple Email + Password Login & Create Account tabs with clear guidance
 * - Built-in Password Reset & Email Verification assistant
 */
export const AuthModal: React.FC = () => {
  const {
    user,
    authModalState,
    closeAuthModal,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshCurrentUser,
    signOutUser,
    homeCountry,
    siteTheme,
    language,
    setLanguage,
  } = useBikay();

  const [mode, setMode] = useState<'login' | 'register'>(authModalState.mode);
  const [showResetForm, setShowResetForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busyGoogle, setBusyGoogle] = useState(false);
  const [busyEmail, setBusyEmail] = useState(false);
  const [busyVerify, setBusyVerify] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authModalState.open) {
      setMode(authModalState.mode);
      setShowResetForm(false);
      setErrorMsg(null);
      setInfoMsg(null);
    }
  }, [authModalState.open, authModalState.mode]);

  useEffect(() => {
    if (!authModalState.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalState.open, closeAuthModal]);

  const waitingEmailVerification = Boolean(user && !user.emailVerified);
  if (!authModalState.open && !waitingEmailVerification) return null;

  const brandName = siteTheme.brandName || 'Bikay';

  const handleGoogleContinue = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusyGoogle(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusyGoogle(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    setBusyEmail(true);
    try {
      if (showResetForm) {
        await sendPasswordReset(email);
        setInfoMsg('Reset link sent! Check your inbox to set a new password, then sign in.');
        setShowResetForm(false);
        return;
      }

      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }

      if (mode === 'register') {
        if (fullName.trim().length < 2) {
          setErrorMsg('Enter your full or display name so buyers and sellers know who you are.');
          return;
        }
        await registerWithEmail(fullName, email, password);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusyEmail(false);
    }
  };

  const handleCheckVerification = async () => {
    setErrorMsg(null);
    setBusyVerify(true);
    try {
      const ok = await refreshCurrentUser();
      if (!ok) {
        setErrorMsg('Verification not confirmed yet. Click the link inside your email first, then tap Continue.');
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusyVerify(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sign in or Register for Bikay"
      onClick={() => {
        if (!waitingEmailVerification) closeAuthModal();
      }}
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bk-surface flex max-h-[94dvh] w-full sm:max-w-md flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {showResetForm ? (
              <button
                type="button"
                onClick={() => {
                  setShowResetForm(false);
                  setErrorMsg(null);
                }}
                aria-label="Back to sign in"
                className="bk-control inline-flex h-9 w-9 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <div className="bk-icon-tile flex h-9 w-9 items-center justify-center border border-transparent shrink-0">
                <ShieldCheck className="h-4 w-4 bk-primary-text" />
              </div>
            )}
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold bk-primary-text">
                <Globe className="h-3 w-3 bk-accent-text" />
                <span>
                  {homeCountry.name} ({homeCountry.code})
                </span>
              </p>
              <h2 className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
                {waitingEmailVerification
                  ? 'Confirm Your Email'
                  : showResetForm
                  ? 'Reset Your Password'
                  : mode === 'register'
                  ? `Create Free ${brandName} Account`
                  : `Sign In to ${brandName}`}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <label className="bk-control bk-inset inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 min-h-[36px] cursor-pointer">
              <Globe className="h-3 w-3 bk-primary-text shrink-0" />
              <select
                value={language}
                onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
                aria-label="Switch language"
                className="bg-transparent text-[11px] font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer max-w-[76px]"
              >
                {LANGUAGES.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>
            {!waitingEmailVerification && (
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Close sign in window"
                className="bk-control inline-flex h-9 w-9 items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {waitingEmailVerification && user ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  <Mail className="h-4 w-4" />
                  Verification link sent to {user.email}
                </p>
                <p className="text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
                  Open your inbox and click the verification link, then click{' '}
                  <strong>I Verified — Continue</strong> below to choose your neighborhood and start posting or buying.
                </p>
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                  {errorMsg}
                </p>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={busyVerify}
                  onClick={() => void handleCheckVerification()}
                  className="bk-btn-primary flex w-full items-center justify-center gap-2 py-3 px-4 text-sm font-semibold cursor-pointer min-h-[46px]"
                >
                  {busyVerify ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>I Verified — Continue</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void resendVerificationEmail()}
                    className="bk-control flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 py-2.5 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[42px]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Resend Email
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="bk-control flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 py-2.5 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[42px]"
                  >
                    Use Another Account
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Clear Switch Tabs: Sign In | Create Account */}
              {!showResetForm && (
                <div
                  role="tablist"
                  aria-label="Choose Sign In or Register"
                  className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-all cursor-pointer min-h-[42px] ${
                      mode === 'login'
                        ? 'bk-surface text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    onClick={() => {
                      setMode('register');
                      setErrorMsg(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-all cursor-pointer min-h-[42px] ${
                      mode === 'register'
                        ? 'bk-surface text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Register Free</span>
                  </button>
                </div>
              )}

              {/* 1-Tap Google Primary Button */}
              {!showResetForm && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={busyGoogle || busyEmail}
                    onClick={() => void handleGoogleContinue()}
                    className="bk-control flex w-full items-center justify-center gap-2.5 border border-slate-300 dark:border-slate-700 bk-inset px-4 py-3 text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/80 active:scale-[0.99] transition-all cursor-pointer min-h-[48px]"
                  >
                    {busyGoogle ? (
                      <Loader2 className="h-4 w-4 animate-spin bk-accent-text" />
                    ) : (
                      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#EA4335"
                          d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                        />
                      </svg>
                    )}
                    <span>
                      {busyGoogle
                        ? 'Connecting to Google...'
                        : mode === 'register'
                        ? 'Register Instantly with Google'
                        : 'Continue with Google'}
                    </span>
                  </button>
                  <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                    Fastest option — instant verification, no extra password to remember.
                  </p>
                </div>
              )}

              {!showResetForm && (
                <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span>or with email</span>
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>
              )}

              {!showResetForm && (
                <div className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 px-3 py-2 text-[11px] font-medium text-emerald-900 dark:text-emerald-200 text-center">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Your phone &amp; exact area stay private · Free account · Zero spam</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {infoMsg}
                </div>
              )}

              {/* Email / Password Form */}
              <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
                {mode === 'register' && !showResetForm && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Your Name
                    </label>
                    <div className="relative mt-1.5">
                      <UserCheck className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Ayesha Khan or Store Owner"
                        className="bk-control w-full border border-slate-300 dark:border-slate-700 bg-transparent pl-9 pr-3.5 py-2.5 text-sm min-h-[44px]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="bk-control w-full border border-slate-300 dark:border-slate-700 bg-transparent pl-9 pr-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                </div>

                {!showResetForm && (
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowResetForm(true);
                            setErrorMsg(null);
                            setInfoMsg(null);
                          }}
                          className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative mt-1.5">
                      <KeyRound className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'register' ? 'Create a password (6+ chars)' : 'Enter your password'}
                        className="bk-control w-full border border-slate-300 dark:border-slate-700 bg-transparent pl-9 pr-10 py-2.5 text-sm min-h-[44px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {mode === 'register' && password.length > 0 && (() => {
                      const strength = evaluatePasswordStrength(password);
                      const barColors = [
                        'bg-rose-500',
                        'bg-amber-500',
                        'bg-sky-500',
                        'bg-emerald-500',
                      ];
                      const activeColor = barColors[strength.score];
                      return (
                        <div className="mt-2 space-y-1">
                          <div className="grid grid-cols-3 gap-1">
                            {[1, 2, 3].map((step) => (
                              <span
                                key={step}
                                className={`h-1.5 rounded-full transition-colors ${
                                  strength.score >= step
                                    ? activeColor
                                    : 'bg-slate-200 dark:bg-slate-800'
                                }`}
                              />
                            ))}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {strength.label}
                            </span>{' '}
                            · {strength.hint}
                          </p>
                        </div>
                      );
                    })()}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busyEmail || busyGoogle}
                  className="bk-btn-primary flex w-full items-center justify-center gap-2 py-3 px-4 text-sm font-semibold active:scale-[0.99] transition-all cursor-pointer min-h-[46px]"
                >
                  {busyEmail && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {showResetForm
                      ? 'Send Password Reset Email'
                      : mode === 'register'
                      ? 'Create Free Account'
                      : 'Sign In with Email'}
                  </span>
                </button>
              </form>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                {mode === 'login' ? (
                  <>
                    New to {brandName}?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setShowResetForm(false);
                        setErrorMsg(null);
                      }}
                      className="font-semibold bk-accent-text hover:underline cursor-pointer"
                    >
                      Register for free in 30 seconds
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setShowResetForm(false);
                        setErrorMsg(null);
                      }}
                      className="font-semibold bk-primary-text hover:underline cursor-pointer"
                    >
                      Sign In here
                    </button>
                  </>
                )}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
