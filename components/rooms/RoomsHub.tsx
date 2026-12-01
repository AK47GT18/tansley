'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  IoAddCircle,
  IoGlobeOutline,
  IoLockClosed,
  IoPlay,
  IoArrowForward,
  IoCopyOutline,
  IoCheckmark,
  IoLogInOutline,
  IoEnterOutline,
  IoTrash,
} from 'react-icons/io5';
import { useSession } from '@/lib/auth/client';
import { SignOutButton } from '@/components/auth/SignOutButton';

interface RoomRecord {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  visibility: 'public' | 'private' | 'invite_only';
  status: string;
}

export default function RoomsHub() {
  const router = useRouter();
  const { data: session, isPending: sessionLoading } = useSession();

  const [publicRooms, setPublicRooms] = useState<RoomRecord[]>([]);
  const [myRooms, setMyRooms] = useState<Array<{ room: RoomRecord; role: string }>>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  const [roomName, setRoomName] = useState('');
  const [roomDesc, setRoomDesc] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/rooms')
      .then((r) => (r.ok ? r.json() : { publicRooms: [], myRooms: [] }))
      .then((data) => {
        if (Array.isArray(data.publicRooms)) setPublicRooms(data.publicRooms);
        if (Array.isArray(data.myRooms)) setMyRooms(data.myRooms);
      })
      .catch(() => {})
      .finally(() => setLoadingRooms(false));
  }, [session?.user?.id]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!roomName.trim()) {
      setCreateError('Give your watch party a name.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/v1/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roomName.trim(),
          description: roomDesc.trim() || undefined,
          visibility,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(data.error || 'Could not create room.');
        setCreating(false);
        return;
      }
      if (data.room?.slug) {
        router.push(`/rooms/${data.room.slug}`);
      }
    } catch {
      setCreateError('Network error creating room.');
      setCreating(false);
    }
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().replace(/^.*\/rooms\//, '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleaned) return;
    router.push(`/rooms/${cleaned}`);
  };

  const copyRoomInvite = (slug: string) => {
    const url = `${window.location.origin}/rooms/${slug}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!confirm('Delete this room? This cannot be undone.')) return;
    setDeletingRoom(roomId);
    try {
      const res = await fetch(`/api/v1/rooms/${roomId}`, { method: 'DELETE' });
      if (res.ok) {
        setMyRooms((prev) => prev.filter((r) => r.room.id !== roomId));
      }
    } catch {}
    setDeletingRoom(null);
  };

  return (
    <div className="min-h-dvh w-full bg-[#0a0a0a] text-white flex flex-col selection:bg-[#e50914] selection:text-white">
      {/* ── TOP NAVBAR ── */}
      <header className="w-full px-4 sm:px-10 h-16 border-b-2 border-[#e50914] bg-[#0a0a0a] flex items-center justify-between sticky top-0 z-30">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#e50914] text-white flex items-center justify-center font-display font-bold text-xl border-2 border-white">
            T
          </div>
          <span className="font-display font-bold text-xl tracking-tight text-white">Tansley</span>
        </Link>

        <div className="flex items-center gap-2.5">
          {!sessionLoading && session?.user ? (
            <div className="flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-full bg-[#161616] border border-white/25 text-xs font-bold text-white truncate max-w-[140px]">
                {session.user.name || session.user.email}
              </span>
              <SignOutButton className="px-3 py-1.5 rounded-xl border border-white/25 bg-[#161616] hover:bg-white hover:text-black text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50" />
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3.5 py-1.5 rounded-xl border border-white/25 text-xs font-bold text-white hover:bg-white hover:text-black transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="px-3.5 py-1.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-bold border border-white transition-colors"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-10">
        {/* ── HERO + CREATE ROOM & JOIN BY CODE ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Room Card */}
          <div className="lg:col-span-7 bg-white text-black rounded-3xl border-4 border-black shadow-[8px_8px_0px_#e50914] p-5 sm:p-8">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#e50914] text-white text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                  Host a Party
                </span>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-black">
                  Create a Watch Room
                </h1>
              </div>
            </div>

            {!sessionLoading && !session?.user ? (
              <div className="p-5 rounded-2xl bg-[#f6f3ee] border-2 border-black space-y-3">
                <p className="text-sm font-bold text-black">
                  Sign in or create an account to host your own Public or Private rooms.
                </p>
                <p className="text-xs text-zinc-600 font-medium">
                  Want to just jump in? Anyone can enter any Public Room below without an invite!
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Link
                    href="/register"
                    className="px-4 py-2.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-extrabold border-2 border-black shadow-[3px_3px_0px_#0a0a0a] inline-flex items-center gap-1.5"
                  >
                    <IoAddCircle size={15} />
                    <span>Create Account</span>
                  </Link>
                  <Link
                    href="/login"
                    className="px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <IoLogInOutline size={15} />
                    <span>Sign In</span>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateRoom} className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-black mb-1">
                    Room Name
                  </label>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Friday Night Horror Marathon"
                    className="w-full px-3.5 py-3 rounded-xl bg-[#f6f3ee] border-2 border-black text-base sm:text-sm font-semibold text-black focus:outline-none focus:bg-white focus:border-[#e50914]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-black mb-1">
                    What are we watching? (Optional)
                  </label>
                  <input
                    type="text"
                    value={roomDesc}
                    onChange={(e) => setRoomDesc(e.target.value)}
                    placeholder="YouTube, B2 episodes, or live screen..."
                    className="w-full px-3.5 py-3 rounded-xl bg-[#f6f3ee] border-2 border-black text-base sm:text-sm font-semibold text-black focus:outline-none focus:bg-white focus:border-[#e50914]"
                  />
                </div>

                {/* Public vs Private Toggle */}
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-black mb-1.5">
                    Room Privacy
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setVisibility('public')}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        visibility === 'public'
                          ? 'bg-[#e50914] text-white border-black shadow-[3px_3px_0px_#0a0a0a]'
                          : 'bg-[#f6f3ee] text-black border-black hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-extrabold text-sm">
                        <IoGlobeOutline size={17} />
                        <span>Public Room</span>
                      </div>
                      <p className={`text-[11px] mt-1 font-medium ${visibility === 'public' ? 'text-white/90' : 'text-zinc-600'}`}>
                        Listed in lobby — anyone can enter even without an invite.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setVisibility('private')}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        visibility === 'private'
                          ? 'bg-black text-white border-black shadow-[3px_3px_0px_#e50914]'
                          : 'bg-[#f6f3ee] text-black border-black hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-extrabold text-sm">
                        <IoLockClosed size={16} />
                        <span>Private Room</span>
                      </div>
                      <p className={`text-[11px] mt-1 font-medium ${visibility === 'private' ? 'text-white/80' : 'text-zinc-600'}`}>
                        Hidden from lobby — only people with your invite link or code.
                      </p>
                    </button>
                  </div>
                </div>

                {createError && (
                  <p className="text-xs font-bold text-[#e50914]">{createError}</p>
                )}

                <button
                  type="submit"
                  disabled={creating}
                  className="w-full py-3.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white font-display font-bold text-base border-2 border-black shadow-[4px_4px_0px_#0a0a0a] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <span>{creating ? 'Opening Room...' : `Create ${visibility === 'public' ? 'Public' : 'Private'} Room`}</span>
                  <IoArrowForward size={18} />
                </button>
              </form>
            )}
          </div>

          {/* Join by Invite Code + Quick Party */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleJoinByCode}
              className="bg-[#141414] border-2 border-white/20 rounded-3xl p-5 sm:p-6 space-y-3"
            >
              <h2 className="font-display font-bold text-xl text-white flex items-center gap-2">
                <IoEnterOutline className="text-[#e50914]" size={22} />
                <span>Join by Code or Link</span>
              </h2>
              <p className="text-xs text-white/65 font-medium">
                Got an invite code for a private room? Paste it below to jump right in.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="e.g. a1b2c3d4 or party-alpha-01"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-black border-2 border-white/25 text-base sm:text-sm font-semibold text-white placeholder:text-white/35 focus:outline-none focus:border-[#e50914]"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-extrabold border border-white cursor-pointer"
                >
                  Join
                </button>
              </div>
            </form>

            {/* Featured Open Room */}
            <div className="bg-crimson-stripes rounded-3xl border-4 border-white p-5 sm:p-6 space-y-3">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-black text-white text-[10px] font-extrabold uppercase tracking-wider">
                Open Lounge
              </span>
              <h3 className="font-display font-bold text-2xl text-white">
                Friday Night Popcorn Party
              </h3>
              <p className="text-xs text-white/90 font-medium">
                Always-on public room. Test YouTube sync, episode folders, subtitles, and voice &amp; cam right now.
              </p>
              <Link
                href="/rooms/party-alpha-01"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-900 text-white text-xs font-extrabold border-2 border-white"
              >
                <IoPlay size={14} className="text-[#e50914]" />
                <span>Enter Open Room</span>
              </Link>
            </div>
          </div>
        </div>

        {/* ── YOUR ROOMS (Signed-in user's Public & Private rooms) ── */}
        {session?.user && myRooms.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display font-bold text-2xl text-white">
              Your Rooms
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myRooms.map(({ room, role }) => (
                <div
                  key={room.id}
                  className="p-4 rounded-2xl bg-[#141414] border-2 border-white/20 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase flex items-center gap-1 ${
                          room.visibility === 'public'
                            ? 'bg-[#e50914] text-white'
                            : 'bg-white text-black'
                        }`}
                      >
                        {room.visibility === 'public' ? <IoGlobeOutline size={11} /> : <IoLockClosed size={11} />}
                        {room.visibility}
                      </span>
                      <span className="text-[11px] font-bold text-white/50 uppercase">{role}</span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-white truncate">{room.name}</h3>
                    {room.description && (
                      <p className="text-xs text-white/60 line-clamp-2">{room.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/rooms/${room.slug}`}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#e50914] hover:bg-red-700 text-white text-xs font-extrabold text-center"
                    >
                      Enter Room
                    </Link>
                    <button
                      type="button"
                      onClick={() => copyRoomInvite(room.slug)}
                      className="py-2 px-3 rounded-xl bg-black hover:bg-white hover:text-black text-white border border-white/25 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedSlug === room.slug ? <IoCheckmark size={14} className="text-[#e50914]" /> : <IoCopyOutline size={14} />}
                      <span>{copiedSlug === room.slug ? 'Copied' : 'Invite'}</span>
                    </button>
                    {role === 'host' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRoom(room.id)}
                        disabled={deletingRoom === room.id}
                        title="Delete room"
                        className="py-2 px-3 rounded-xl bg-black hover:bg-red-950 text-white border border-red-500/40 hover:border-red-500 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <IoTrash size={14} className="text-[#e50914]" />
                        <span>{deletingRoom === room.id ? '…' : 'Delete'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── PUBLIC ROOMS DIRECTORY (Open to everyone, no invite needed) ── */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-2xl text-white flex items-center gap-2">
                <IoGlobeOutline className="text-[#e50914]" />
                <span>Public Rooms</span>
              </h2>
              <p className="text-xs text-white/60 font-medium">
                Open to everyone — click any room to join without an invite.
              </p>
            </div>
          </div>

          {loadingRooms ? (
            <div className="text-xs font-bold text-white/50 py-6">Loading public rooms...</div>
          ) : publicRooms.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#141414] border border-white/15 text-sm text-white/70 font-medium">
              No custom public rooms yet. Create one above or jump into the Open Lounge!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {publicRooms.map((room) => (
                <Link
                  key={room.id}
                  href={`/rooms/${room.slug}`}
                  className="group p-4 rounded-2xl bg-[#141414] hover:bg-[#1e1e1e] border-2 border-white/15 hover:border-[#e50914] transition-all flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-[#e50914] text-white text-[10px] font-extrabold uppercase">
                        Public
                      </span>
                      <span className="text-[11px] font-mono text-white/45">#{room.slug}</span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-white group-hover:text-[#e50914] transition-colors truncate">
                      {room.name}
                    </h3>
                    {room.description && (
                      <p className="text-xs text-white/60 line-clamp-2">{room.description}</p>
                    )}
                  </div>
                  <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <IoPlay size={12} className="text-[#e50914]" />
                    <span>Join Watch Party</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
