import { Suspense } from 'react';
import Link from 'next/link';
import { headers } from 'next/headers';
import { connection } from 'next/server';
import { auth } from '@/lib/auth';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { db } from '@/lib/db';
import { rooms, user } from '@/lib/db/schema';
import { sql } from 'drizzle-orm';
import {
  FiPlay,
  FiFilm,
  FiRadio,
  FiArrowRight,
  FiZap,
  FiStar,
} from 'react-icons/fi';

async function SystemStatusBadge() {
  await connection();
  let dbStatus = 'disconnected';
  let dbLatency = 0;

  try {
    const start = performance.now();
    await db.execute(sql`SELECT 1`);
    dbLatency = Math.round(performance.now() - start);
    dbStatus = 'connected';
  } catch {
    dbStatus = 'error';
  }

  return (
    <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#161616] border border-white/20 text-white text-xs font-bold">
      <span
        className={`h-2 w-2 rounded-full ${
          dbStatus === 'connected' ? 'bg-[#e50914] animate-pulse' : 'bg-white'
        }`}
      />
      {dbStatus === 'connected' ? `Neon Live (${dbLatency}ms)` : 'DB Offline'}
    </span>
  );
}

async function StatsSummary() {
  await connection();
  let roomCount = 0;
  let userCount = 0;

  try {
    const [roomsResult] = await db.select({ count: sql<number>`count(*)::int` }).from(rooms);
    const [usersResult] = await db.select({ count: sql<number>`count(*)::int` }).from(user);
    roomCount = roomsResult?.count ?? 0;
    userCount = usersResult?.count ?? 0;
  } catch {
    // fallback
  }

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="flex items-center gap-3">
        <span className="px-3.5 py-1.5 rounded-xl bg-[#e50914] text-white font-display font-bold text-2xl border-2 border-white shadow-[3px_3px_0px_#ffffff]">
          {roomCount}
        </span>
        <span className="text-sm font-extrabold uppercase tracking-wider text-white">
          Active Rooms
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="px-3.5 py-1.5 rounded-xl bg-white text-black font-display font-bold text-2xl border-2 border-white shadow-[3px_3px_0px_#e50914]">
          {userCount}
        </span>
        <span className="text-sm font-extrabold uppercase tracking-wider text-white">
          Couch Crew
        </span>
      </div>
    </div>
  );
}

async function HeaderAuthActions() {
  await connection();
  let sessionUser: { name?: string | null; email?: string | null } | null = null;
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    sessionUser = session?.user ?? null;
  } catch {
    sessionUser = null;
  }

  if (sessionUser) {
    const displayName = sessionUser.name || sessionUser.email?.split('@')[0] || 'Crew';
    return (
      <>
        <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#161616] border border-white/20 text-white text-xs font-bold">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="max-w-[120px] truncate">{displayName}</span>
        </span>
        <Link
          href="/rooms"
          className="px-4 py-2 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-sm font-bold border-2 border-white shadow-[3px_3px_0px_#ffffff] transition-all"
        >
          My Rooms
        </Link>
        <SignOutButton />
      </>
    );
  }

  return (
    <>
      <Link
        href="/login"
        className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-black text-sm font-bold transition-colors"
      >
        Sign In
      </Link>
      <Link
        href="/register"
        className="px-4 py-2 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-sm font-bold border-2 border-white shadow-[3px_3px_0px_#ffffff] transition-all"
      >
        Join Free
      </Link>
    </>
  );
}

async function HeroSecondaryAction() {
  await connection();
  let signedIn = false;
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    signedIn = Boolean(session?.user);
  } catch {
    signedIn = false;
  }

  if (signedIn) {
    return null;
  }

  return (
    <Link
      href="/register"
      className="px-7 py-4 rounded-2xl bg-white hover:bg-zinc-200 hover:-translate-y-0.5 text-black font-display font-bold text-lg border-2 border-white flex items-center gap-2 transition-all"
    >
      <span>Create Free Account</span>
    </Link>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen w-full flex flex-col bg-[#0a0a0a] text-white selection:bg-[#e50914] selection:text-white animate-fade-in">

      {/* ── FULL-WIDTH DARK NAVBAR ── */}
      <header className="w-full h-18 px-6 sm:px-12 border-b-2 border-[#e50914] bg-[#0a0a0a] flex items-center justify-between sticky top-0 z-30">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="h-10 w-10 rounded-xl bg-[#e50914] text-white flex items-center justify-center font-display font-bold text-2xl border-2 border-white shadow-[3px_3px_0px_#ffffff] group-hover:translate-x-0.5 transition-transform">
            T
          </div>
          <span className="font-display font-bold text-2xl tracking-tight text-white">Tansley</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-sm font-extrabold uppercase tracking-wider text-white/80">
          <a href="#modes" className="hover:text-[#e50914] transition-colors">Playback Modes</a>
          <Link href="/rooms" className="hover:text-[#e50914] transition-colors">All Rooms</Link>
          <Link href="/api/health" className="hover:text-[#e50914] transition-colors">Health</Link>
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <Suspense
              fallback={
                <span className="px-3.5 py-1.5 rounded-full bg-[#161616] text-white text-xs font-bold">
                  Checking DB...
                </span>
              }
            >
              <SystemStatusBadge />
            </Suspense>
          </div>

          <Suspense
            fallback={
              <div className="h-9 w-36 rounded-xl bg-white/10 animate-pulse" />
            }
          >
            <HeaderAuthActions />
          </Suspense>
        </div>
      </header>

      {/* ── FULL-BLEED CINEMA STAGE HERO ── */}
      <section className="w-full bg-cinema-stage text-white px-6 sm:px-12 py-14 sm:py-20 border-b-2 border-white/15 relative overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-10">

          {/* Left Copy (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#e50914] text-white text-xs font-extrabold uppercase tracking-widest border border-white/30">
              <FiZap size={13} />
              <span>Zero-Drift Watch Parties</span>
            </div>

            <h1 className="font-display text-5xl sm:text-6xl xl:text-7xl font-bold leading-[0.98] tracking-tight text-white">
              Watch together.<br />
              <span className="text-[#e50914] inline-flex items-center gap-2">
                Scream
                <FiStar className="text-[#e50914] animate-twinkle inline" size={34} />
              </span>{' '}
              at the<br />
              same scene.
            </h1>

            <p className="text-white/80 text-lg sm:text-xl font-medium max-w-xl leading-relaxed">
              Ditch the &ldquo;3, 2, 1, hit play!&rdquo; countdown. Tansley locks YouTube, uploaded movies, and live screen shares in tight sync while your crew talks trash over LiveKit.
            </p>

            {/* Bold Action Row */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/rooms"
                className="px-7 py-4 rounded-2xl bg-[#e50914] hover:bg-red-700 hover:-translate-y-0.5 text-white font-display font-bold text-lg border-2 border-white shadow-[5px_5px_0px_#ffffff] flex items-center gap-2.5 transition-all"
              >
                <span>Browse &amp; Join Rooms</span>
                <FiArrowRight size={20} />
              </Link>
              <Suspense fallback={null}>
                <HeroSecondaryAction />
              </Suspense>
            </div>
          </div>

          {/* Right Goofy Visual Stage (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-5 relative">
            <div className="rounded-3xl overflow-hidden border-4 border-[#e50914] bg-black shadow-[10px_10px_0px_#ffffff] hover:-translate-y-1 transition-transform duration-300">
              <img
                src="/images/watch-party-duo.jpg"
                alt="Two goofy friends watching a movie with popcorn and soda"
                className="w-full h-72 sm:h-80 object-cover object-center"
              />
            </div>

            {/* Ticket Stub Callout */}
            <div className="p-4 rounded-2xl bg-[#e50914] text-white border-2 border-white shadow-[5px_5px_0px_#ffffff] flex items-center justify-between gap-4 hover:-translate-y-0.5 transition-transform">
              <div className="flex items-center gap-3.5">
                <img
                  src="/images/host-mascot.jpg"
                  alt="Cinema mascot"
                  className="h-14 w-14 rounded-xl object-cover border-2 border-black shrink-0 hover-wiggle"
                />
                <div>
                  <div className="font-display font-bold text-base leading-tight">
                    Popcorn Ticket #001
                  </div>
                  <div className="text-xs font-bold text-white/90">
                    Room: party-alpha-01 · Ready now
                  </div>
                </div>
              </div>
              <Link
                href="/rooms/party-alpha-01"
                className="px-4 py-2 rounded-xl bg-black text-white text-xs font-extrabold uppercase tracking-wider hover:bg-white hover:text-black transition-colors shrink-0"
              >
                Enter
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── SOLID RED MARQUEE STRIP ── */}
      <div className="w-full bg-[#e50914] text-white py-3.5 px-6 border-b-2 border-white/20 overflow-hidden">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-4 text-xs sm:text-sm font-extrabold uppercase tracking-widest">
          <span>★ YouTube Lockstep Sync</span>
          <span>★ Backblaze B2 Movie Vault</span>
          <span>★ LiveKit Voice &amp; Screen</span>
          <span>★ Neon Authoritative State</span>
        </div>
      </div>

      {/* ── 3 PLAYBACK MODES SECTION (DARK CINEMA GRID, NOT FLAT WHITE) ── */}
      <section id="modes" className="w-full bg-cinema-grid px-6 sm:px-12 py-14 sm:py-16">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#e50914] text-white text-xs font-extrabold uppercase tracking-wider mb-3">
                One Room · Three Engines
              </span>
              <h2 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight">
                Pick your flavor of chaos
              </h2>
            </div>

            <Suspense fallback={null}>
              <StatsSummary />
            </Suspense>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-7 rounded-3xl border-2 border-white bg-[#f6f3ee] text-black shadow-[6px_6px_0px_#e50914] hover:-translate-y-1 transition-transform flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="h-14 w-14 rounded-2xl bg-[#e50914] text-white border-2 border-black flex items-center justify-center">
                  <FiPlay size={26} />
                </div>
                <h3 className="font-display text-2xl font-bold text-black">
                  Mode A · YouTube Sync
                </h3>
                <p className="text-sm text-zinc-800 font-medium leading-relaxed">
                  Paste any YouTube link. Pause, scrub, or skip and everyone&apos;s player snaps to the exact millisecond.
                </p>
              </div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#e50914]">
                External Media Strategy
              </span>
            </div>

            <div className="p-7 rounded-3xl border-2 border-[#e50914] bg-[#0a0a0a] text-white shadow-[6px_6px_0px_#ffffff] hover:-translate-y-1 transition-transform flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="h-14 w-14 rounded-2xl bg-white text-black flex items-center justify-center">
                  <FiFilm size={26} />
                </div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Mode B · B2 Movie Vault
                </h3>
                <p className="text-sm text-white/80 font-medium leading-relaxed">
                  Upload local MP4 or MKV files straight to private Backblaze B2 storage and stream directly to the room.
                </p>
              </div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#e50914]">
                Shared Hosted Strategy
              </span>
            </div>

            <div className="p-7 rounded-3xl border-2 border-white bg-[#f6f3ee] text-black shadow-[6px_6px_0px_#e50914] hover:-translate-y-1 transition-transform flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="h-14 w-14 rounded-2xl bg-black text-white flex items-center justify-center">
                  <FiRadio size={26} />
                </div>
                <h3 className="font-display text-2xl font-bold text-black">
                  Mode C · Live Screen SFU
                </h3>
                <p className="text-sm text-zinc-800 font-medium leading-relaxed">
                  Go live with your browser tab, mic, and camera over LiveKit Cloud with sub-second latency.
                </p>
              </div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-black">
                Real-Time LiveKit Strategy
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── FULL-WIDTH BLACK FOOTER ── */}
      <footer className="mt-auto w-full bg-[#0a0a0a] text-white px-6 sm:px-12 py-6 border-t-2 border-white/15">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-bold">
          <div className="flex items-center gap-3">
            <span className="font-display text-base text-white">Tansley</span>
            <span className="text-white/40">·</span>
            <span className="text-white/70">Neon · Better Auth · LiveKit · Backblaze B2</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/rooms" className="hover:text-[#e50914] transition-colors">All Rooms</Link>
            <Link href="/login" className="hover:text-[#e50914] transition-colors">Login</Link>
            <Link href="/register" className="hover:text-[#e50914] transition-colors">Sign Up</Link>
            <Link href="/rooms/party-alpha-01" className="hover:text-[#e50914] transition-colors">Demo Room</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
