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
} from 'react-icons/fi';
import { signIn, signUp } from '@/lib/auth/client';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthFrame({ initialMode = 'login' }: { initialMode?: 'login' | 'signup' }) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState<{ name: boolean; email: boolean; password: boolean }>({
    name: false,
    email: false,
    password: false,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const validateName = (val: string) => {
    if (mode !== 'signup') return null;
    if (!val.trim()) return 'Pick a nickname so your crew knows who you are.';
    if (val.trim().length < 2) return 'Nickname needs at least 2 characters.';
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
    return null;
  };

  const nameError = touched.name ? validateName(name) : null;
  const emailError = touched.email ? validateEmail(email) : null;
  const passwordError = touched.password ? validatePassword(password) : null;

  const isEmailValid = !validateEmail(email);
  const isPasswordValid = !validatePassword(password);
  const isNameValid = mode === 'login' || !validateName(name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    setError(null);
    setSuccessMsg(null);

    if (validateName(name) || validateEmail(email) || validatePassword(password)) {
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
          setTimeout(() => { router.push('/'); router.refresh(); }, 500);
        }
      } else {
        const res = await signIn.email({ email: email.trim(), password });
        if (res.error) {
          setError(res.error.message || 'Invalid credentials.');
        } else {
          setSuccessMsg('Welcome back! Entering the party...');
          setTimeout(() => { router.push('/'); router.refresh(); }, 500);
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
    setTouched({ name: false, email: true, password: true });
    setError(null);
    setLoading(true);
    try {
      const res = await signIn.email({ email: 'host@tansley.live', password: 'Password123!' });
      if (res.error) {
        setError(res.error.message || 'Demo login failed');
      } else {
        setSuccessMsg('Signed in as Demo Host!');
        setTimeout(() => { router.push('/'); router.refresh(); }, 500);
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
    setTouched({ name: false, email: false, password: false });
  };

  return (
    <div className="w-screen h-screen overflow-hidden flex bg-halftone-cream selection:bg-[#e50914] selection:text-white animate-fade-in">

      {/* ── LEFT PANEL: Crimson Halftone Showcase + Goofy 3D Illustration ── */}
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
      <div className="flex-1 h-full bg-halftone-cream overflow-y-auto flex flex-col justify-center px-8 sm:px-14 lg:px-20 py-10 relative">

        <div className="flex lg:hidden items-center gap-3 mb-8">
          <div className="h-10 w-10 rounded-xl bg-[#e50914] flex items-center justify-center font-display font-bold text-white text-xl border-2 border-black">
            T
          </div>
          <span className="font-display font-bold text-black text-2xl tracking-tight">Tansley</span>
        </div>

        <div className="w-full max-w-md mx-auto bg-white p-8 sm:p-9 rounded-3xl border-2 border-black shadow-[8px_8px_0px_#0a0a0a]">
          <div className="mb-7">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black text-white text-xs font-bold uppercase tracking-wider mb-3">
              <FiStar size={11} className="text-[#e50914] animate-twinkle" />
              {mode === 'login' ? 'Member Entrance' : 'New Couch Potato'}
            </span>
            <h2 className="font-display text-4xl font-bold text-black tracking-tight">
              {mode === 'login' ? 'Welcome back!' : 'Hop on the couch'}
            </h2>
            <p className="text-sm text-zinc-600 mt-1.5 font-medium">
              {mode === 'login'
                ? 'Sign in to jump right back into your watch party.'
                : 'Make an account in 10 seconds and bring the snacks.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-[#e50914] text-white text-sm font-bold border-2 border-black flex items-center gap-2">
              <FiAlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-black text-white text-sm font-bold flex items-center gap-2">
              <FiCheckCircle size={16} className="text-[#e50914] shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-extrabold text-black uppercase tracking-wider mb-1.5">
                  Your Nickname
                </label>
                <div className="relative">
                  <FiUser className="absolute left-4 top-1/2 -translate-y-1/2 text-black" size={16} />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                    placeholder="Captain Popcorn"
                    aria-invalid={Boolean(nameError)}
                    className={`w-full pl-11 pr-10 py-3.5 rounded-xl border-2 bg-[#f6f3ee] text-sm font-semibold text-black placeholder:text-zinc-400 focus:outline-none focus:bg-white transition-colors ${
                      nameError ? 'border-[#e50914]' : 'border-black focus:border-[#e50914]'
                    }`}
                  />
                  {touched.name && isNameValid && (
                    <FiCheckCircle className="absolute right-4 top-1/2 -translate-y-1/2 text-black" size={16} />
                  )}
                </div>
                {nameError && (
                  <p className="mt-1.5 text-xs font-bold text-[#e50914] flex items-center gap-1.5">
                    <FiAlertCircle size={13} className="shrink-0" />
                    <span>{nameError}</span>
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-extrabold text-black uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-black" size={16} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(emailError)}
                  className={`w-full pl-11 pr-10 py-3.5 rounded-xl border-2 bg-[#f6f3ee] text-sm font-semibold text-black placeholder:text-zinc-400 focus:outline-none focus:bg-white transition-colors ${
                    emailError ? 'border-[#e50914]' : 'border-black focus:border-[#e50914]'
                  }`}
                />
                {touched.email && isEmailValid && (
                  <FiCheckCircle className="absolute right-4 top-1/2 -translate-y-1/2 text-black" size={16} />
                )}
              </div>
              {emailError && (
                <p className="mt-1.5 text-xs font-bold text-[#e50914] flex items-center gap-1.5">
                  <FiAlertCircle size={13} className="shrink-0" />
                  <span>{emailError}</span>
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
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
                <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-black" size={16} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  placeholder="••••••••••••"
                  aria-invalid={Boolean(passwordError)}
                  className={`w-full pl-11 pr-12 py-3.5 rounded-xl border-2 bg-[#f6f3ee] text-sm font-semibold text-black placeholder:text-zinc-400 focus:outline-none focus:bg-white transition-colors ${
                    passwordError ? 'border-[#e50914]' : 'border-black focus:border-[#e50914]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-black hover:text-[#e50914] transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
              {passwordError ? (
                <p className="mt-1.5 text-xs font-bold text-[#e50914] flex items-center gap-1.5">
                  <FiAlertCircle size={13} className="shrink-0" />
                  <span>{passwordError}</span>
                </p>
              ) : (
                mode === 'signup' && (
                  <p className={`mt-1.5 text-xs font-semibold ${isPasswordValid ? 'text-black' : 'text-zinc-500'}`}>
                    {isPasswordValid ? 'Strong enough for movie night!' : 'Minimum 8 characters.'}
                  </p>
                )
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-4 rounded-xl bg-[#e50914] hover:bg-red-700 active:translate-y-0.5 text-white font-display font-bold text-base tracking-wide border-2 border-black shadow-[4px_4px_0px_#0a0a0a] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Let Me In!' : 'Start the Party!'}</span>
                  <FiArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div className="relative my-5">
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
            className="w-full py-3.5 px-4 rounded-xl bg-black hover:bg-zinc-900 text-white text-sm font-bold transition-all flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#e50914]" />
            <span>1-Click Demo Host Login</span>
          </button>

          <p className="text-center text-sm text-zinc-600 font-medium mt-6">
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
