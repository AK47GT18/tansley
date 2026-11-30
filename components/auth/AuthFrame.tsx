'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  FiEye,
  FiEyeOff,
  FiFilm,
  FiPlay,
  FiRadio,
  FiLock,
  FiMail,
  FiUser,
  FiArrowRight,
  FiAlertCircle,
  FiCheckCircle,
  FiStar,
  FiShield,
} from 'react-icons/fi';
import { signIn, signUp } from '@/lib/auth/client';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthFrame({ initialMode = 'login' }: { initialMode?: 'login' | 'signup' }) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState<{
    name: boolean;
    email: boolean;
    password: boolean;
    confirmPassword: boolean;
  }>({
    name: false,
    email: false,
    password: false,
    confirmPassword: false,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Password security rules for signup
  const hasMinLen = password.length >= 8;
  const hasUpperLower = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const passwordScore = [hasMinLen, hasUpperLower, hasNumber, hasSymbol].filter(Boolean).length;

  const validateName = (val: string) => {
    if (mode !== 'signup') return null;
    if (!val.trim()) return 'Pick a nickname so your crew knows who you are.';
    if (val.trim().length < 2) return 'Nickname needs at least 2 characters.';
    if (val.trim().length > 40) return 'Nickname must be 40 characters or less.';
    return null;
  };

  const validateEmail = (val: string) => {
    if (!val.trim()) return 'Email address is required.';
    if (!EMAIL_REGEX.test(val.trim())) return 'Enter a valid email address (e.g. you@example.com).';
    return null;
  };

  const validatePassword = (val: string) => {
    if (!val) return 'Password is required.';
    if (val.length < 8) return 'Password must be at least 8 characters.';
    if (mode === 'signup') {
      if (!/[a-z]/.test(val) || !/[A-Z]/.test(val)) {
        return 'Include both uppercase and lowercase letters.';
      }
      if (!/[0-9]/.test(val)) return 'Include at least one number.';
      if (!/[^A-Za-z0-9]/.test(val)) return 'Include at least one symbol (e.g. !@#$).';
    }
    return null;
  };

  const validateConfirmPassword = (val: string) => {
    if (mode !== 'signup') return null;
    if (!val) return 'Please confirm your password.';
    if (val !== password) return 'Passwords do not match.';
    return null;
  };

  const nameError = touched.name ? validateName(name) : null;
  const emailError = touched.email ? validateEmail(email) : null;
  const passwordError = touched.password ? validatePassword(password) : null;
  const confirmPasswordError = touched.confirmPassword ? validateConfirmPassword(confirmPassword) : null;

  const isEmailValid = !validateEmail(email);
  const isPasswordValid = !validatePassword(password);
  const isConfirmValid = mode === 'login' || !validateConfirmPassword(confirmPassword);
  const isNameValid = mode === 'login' || !validateName(name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, confirmPassword: true });
    setError(null);
    setSuccessMsg(null);

    if (
      validateName(name) ||
      validateEmail(email) ||
      validatePassword(password) ||
      validateConfirmPassword(confirmPassword)
    ) {
      return;
    }

    setLoading(true);

    try {
      if (mode === 'signup') {
        const res = await signUp.email({
          email: email.trim(),
          password,
          name: name.trim() || email.split('@')[0],
        });
        if (res.error) {
          setError(res.error.message || 'Signup failed. Please try again.');
        } else {
          setSuccessMsg('Account created! Grabbing your popcorn...');
          setTimeout(() => {
            router.push('/');
            router.refresh();
          }, 500);
        }
      } else {
        const res = await signIn.email({ email: email.trim(), password });
        if (res.error) {
          setError(res.error.message || 'Invalid credentials.');
        } else {
          setSuccessMsg('Welcome back! Entering the party...');
          setTimeout(() => {
            router.push('/');
            router.refresh();
          }, 500);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setEmail('host@tansley.live');
    setPassword('Password123!');
    setTouched({ name: false, email: true, password: true, confirmPassword: false });
    setError(null);
    setLoading(true);
    try {
      const res = await signIn.email({ email: 'host@tansley.live', password: 'Password123!' });
      if (res.error) {
        setError(res.error.message || 'Demo login failed');
      } else {
        setSuccessMsg('Signed in as Demo Host!');
        setTimeout(() => {
          router.push('/');
          router.refresh();
        }, 500);
      }
    } catch {
      setError('Failed to connect to demo account.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setError(null);
    setSuccessMsg(null);
    setConfirmPassword('');
    setTouched({ name: false, email: false, password: false, confirmPassword: false });
  };

  return (
    <div className="min-h-dvh w-full lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row bg-halftone-cream selection:bg-[#e50914] selection:text-white animate-fade-in">

      {/* ── MOBILE COMPACT CRIMSON HEADER BANNER ── */}
      <div className="flex lg:hidden items-center justify-between px-4 py-3.5 bg-crimson-stripes border-b-4 border-black shrink-0">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-black text-white flex items-center justify-center font-display font-bold text-xl shadow-[3px_3px_0px_#ffffff]">
            T
          </div>
          <span className="font-display font-bold text-white text-xl tracking-tight">Tansley</span>
        </Link>

        <div className="flex items-center gap-2">
          <img
            src="/images/watch-party-duo.jpg"
            alt="Watch party friends"
            className="h-9 w-9 rounded-full object-cover border-2 border-black"
          />
          <span className="px-2.5 py-1 rounded-full bg-black text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
            <FiStar size={10} className="text-[#e50914] animate-twinkle" />
            Popcorn Ready
          </span>
        </div>
      </div>

      {/* ── DESKTOP LEFT PANEL: Crimson Halftone Showcase + Goofy 3D Illustration ── */}
      <div className="hidden lg:flex w-[48%] h-full bg-crimson-stripes flex-col justify-between p-10 xl:p-12 overflow-hidden border-r-4 border-black relative">
        {/* Top Brand */}
        <div className="flex items-center justify-between relative z-10">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="h-11 w-11 rounded-2xl bg-black text-white flex items-center justify-center font-display font-bold text-2xl shadow-[4px_4px_0px_#ffffff] group-hover:translate-x-0.5 group-hover:translate-y-0.5 transition-transform">
              T
            </div>
            <span className="font-display font-bold text-white text-2xl tracking-tight">Tansley</span>
          </Link>

          <span className="px-3.5 py-1.5 rounded-full bg-black text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
            <FiStar size={12} className="text-[#e50914] animate-twinkle" />
            Popcorn Ready
          </span>
        </div>

        {/* Headline */}
        <div className="space-y-4 my-auto py-4 relative z-10">
          <h1 className="font-display text-5xl xl:text-6xl font-bold text-white leading-[1.02] tracking-tight">
            Grab popcorn.<br />
            Press play.<br />
            Goof around.
          </h1>
          <p className="text-white text-base font-medium max-w-md leading-relaxed">
            No more &ldquo;3, 2, 1, click!&rdquo; nonsense. Watch YouTube, your own files, or live screen shares in dead-on sync.
          </p>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black text-white text-xs font-bold">
              <FiPlay size={13} className="text-[#e50914]" /> YouTube Sync
            </span>
            <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white text-black text-xs font-bold border-2 border-black">
              <FiFilm size={13} className="text-[#e50914]" /> B2 Movie Vault
            </span>
            <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black text-white text-xs font-bold">
              <FiRadio size={13} className="text-[#e50914]" /> LiveKit Voice &amp; Screen
            </span>
          </div>
        </div>

        <div className="w-full rounded-3xl overflow-hidden border-4 border-black bg-black shadow-[8px_8px_0px_#0a0a0a] relative z-10 hover:-translate-y-1 transition-transform">
          <img
            src="/images/watch-party-duo.jpg"
            alt="Two goofy friends watching a movie together with popcorn and soda"
            className="w-full h-56 xl:h-64 object-cover object-center"
          />
        </div>
      </div>

      {/* ── RIGHT PANEL: Textured Warm Cream Halftone Form ── */}
      <div className="flex-1 lg:h-full bg-halftone-cream overflow-y-auto flex flex-col justify-center px-4 sm:px-10 lg:px-16 py-6 sm:py-10 relative">

        <div className="w-full max-w-md mx-auto bg-white p-5 sm:p-8 rounded-3xl border-2 border-black shadow-[6px_6px_0px_#0a0a0a] sm:shadow-[8px_8px_0px_#0a0a0a]">
          <div className="mb-5 sm:mb-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black text-white text-[11px] font-bold uppercase tracking-wider mb-2.5">
              <FiStar size={11} className="text-[#e50914] animate-twinkle" />
              {mode === 'login' ? 'Member Entrance' : 'New Couch Potato'}
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-black tracking-tight">
              {mode === 'login' ? 'Welcome back!' : 'Hop on the couch'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 mt-1 font-medium">
              {mode === 'login'
                ? 'Sign in to jump right back into your watch party.'
                : 'Make a secure account in seconds and bring the snacks.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#e50914] text-white text-xs sm:text-sm font-bold border-2 border-black flex items-center gap-2">
              <FiAlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-black text-white text-xs sm:text-sm font-bold flex items-center gap-2">
              <FiCheckCircle size={16} className="text-[#e50914] shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-extrabold text-black uppercase tracking-wider mb-1">
                  Your Nickname
                </label>
                <div className="relative">
                  <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black" size={16} />
                  <input
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                    placeholder="Captain Popcorn"
                    aria-invalid={Boolean(nameError)}
                    className={`w-full pl-10 pr-10 py-3 rounded-xl border-2 bg-[#f6f3ee] text-base sm:text-sm font-semibold text-black placeholder:text-zinc-400 focus:outline-none focus:bg-white transition-colors ${
                      nameError ? 'border-[#e50914]' : 'border-black focus:border-[#e50914]'
                    }`}
                  />
                  {touched.name && isNameValid && (
                    <FiCheckCircle className="absolute right-3.5 top-1/2 -translate-y-1/2 text-black" size={16} />
                  )}
                </div>
                {nameError && (
                  <p className="mt-1 text-xs font-bold text-[#e50914] flex items-center gap-1.5">
                    <FiAlertCircle size={13} className="shrink-0" />
                    <span>{nameError}</span>
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-extrabold text-black uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative">
                <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black" size={16} />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(emailError)}
                  className={`w-full pl-10 pr-10 py-3 rounded-xl border-2 bg-[#f6f3ee] text-base sm:text-sm font-semibold text-black placeholder:text-zinc-400 focus:outline-none focus:bg-white transition-colors ${
                    emailError ? 'border-[#e50914]' : 'border-black focus:border-[#e50914]'
                  }`}
                />
                {touched.email && isEmailValid && (
                  <FiCheckCircle className="absolute right-3.5 top-1/2 -translate-y-1/2 text-black" size={16} />
                )}
              </div>
              {emailError && (
                <p className="mt-1 text-xs font-bold text-[#e50914] flex items-center gap-1.5">
                  <FiAlertCircle size={13} className="shrink-0" />
                  <span>{emailError}</span>
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-extrabold text-black uppercase tracking-wider">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    className="text-xs text-[#e50914] font-bold hover:underline cursor-pointer"
                    onClick={() => setError('Password reset can be configured in settings.')}
                  >
                    Forgot it?
                  </button>
                )}
              </div>
              <div className="relative">
                <FiLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black" size={16} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  placeholder="••••••••••••"
                  aria-invalid={Boolean(passwordError)}
                  className={`w-full pl-10 pr-12 py-3 rounded-xl border-2 bg-[#f6f3ee] text-base sm:text-sm font-semibold text-black placeholder:text-zinc-400 focus:outline-none focus:bg-white transition-colors ${
                    passwordError ? 'border-[#e50914]' : 'border-black focus:border-[#e50914]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-black hover:text-[#e50914] transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
              {passwordError && (
                <p className="mt-1 text-xs font-bold text-[#e50914] flex items-center gap-1.5">
                  <FiAlertCircle size={13} className="shrink-0" />
                  <span>{passwordError}</span>
                </p>
              )}

              {/* Password Strength Meter & Security Checklist (Signup only) */}
              {mode === 'signup' && (
                <div className="mt-2 space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full transition-colors ${
                          passwordScore >= step
                            ? passwordScore === 4
                              ? 'bg-black'
                              : 'bg-[#e50914]'
                            : 'bg-zinc-200'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                    {[
                      { ok: hasMinLen, label: '8+ chars' },
                      { ok: hasUpperLower, label: 'A-z' },
                      { ok: hasNumber, label: '0-9' },
                      { ok: hasSymbol, label: '!@#$' },
                    ].map((rule) => (
                      <span
                        key={rule.label}
                        className={`px-2 py-0.5 rounded-full border ${
                          rule.ok
                            ? 'bg-black text-white border-black'
                            : 'bg-[#f6f3ee] text-zinc-500 border-zinc-300'
                        }`}
                      >
                        {rule.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-extrabold text-black uppercase tracking-wider mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <FiShield className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black" size={16} />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
                    placeholder="Re-enter your password"
                    aria-invalid={Boolean(confirmPasswordError)}
                    className={`w-full pl-10 pr-12 py-3 rounded-xl border-2 bg-[#f6f3ee] text-base sm:text-sm font-semibold text-black placeholder:text-zinc-400 focus:outline-none focus:bg-white transition-colors ${
                      confirmPasswordError ? 'border-[#e50914]' : 'border-black focus:border-[#e50914]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-black hover:text-[#e50914] transition-colors cursor-pointer"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                  </button>
                </div>
                {confirmPasswordError ? (
                  <p className="mt-1 text-xs font-bold text-[#e50914] flex items-center gap-1.5">
                    <FiAlertCircle size={13} className="shrink-0" />
                    <span>{confirmPasswordError}</span>
                  </p>
                ) : (
                  touched.confirmPassword &&
                  isConfirmValid &&
                  isPasswordValid && (
                    <p className="mt-1 text-xs font-bold text-black flex items-center gap-1.5">
                      <FiCheckCircle size={13} className="shrink-0" />
                      <span>Passwords match!</span>
                    </p>
                  )
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 sm:py-4 rounded-xl bg-[#e50914] hover:bg-red-700 active:translate-y-0.5 text-white font-display font-bold text-base tracking-wide border-2 border-black shadow-[4px_4px_0px_#0a0a0a] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Let Me In!' : 'Create Secure Account'}</span>
                  <FiArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div className="relative my-4 sm:my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t-2 border-black/10" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-xs text-zinc-500 uppercase tracking-widest font-bold">
                or quick pass
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            className="w-full py-3 sm:py-3.5 px-4 rounded-xl bg-black hover:bg-zinc-900 text-white text-sm font-bold transition-all flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#e50914]" />
            <span>1-Click Demo Host Login</span>
          </button>

          <p className="text-center text-xs sm:text-sm text-zinc-600 font-medium mt-5">
            {mode === 'login' ? (
              <>
                New around here?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-extrabold text-[#e50914] hover:underline ml-1 cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already got a seat?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-extrabold text-black hover:text-[#e50914] hover:underline ml-1 cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
