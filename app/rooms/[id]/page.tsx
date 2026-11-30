import { Suspense } from 'react';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { rooms } from '@/lib/db/schema';
import { eq, or } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import WatchPartyRoom from '@/components/room/WatchPartyRoom';

export const metadata = {
  title: 'Watch Party Room — Tansley',
  description: 'Live synchronized watch party room',
};

async function RoomContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let canonicalRoomId = id;
  let roomName = id === 'party-alpha-01' ? 'Friday Night Popcorn Party' : `Watch Party #${id.slice(0, 10)}`;
  let userRole: 'host' | 'viewer' = id === 'party-alpha-01' ? 'host' : 'viewer';

  try {
    const [room] = await db
      .select()
      .from(rooms)
      .where(or(eq(rooms.id, id), eq(rooms.slug, id)))
      .limit(1);

    if (room) {
      canonicalRoomId = room.id;
      roomName = room.name;
      const reqHeaders = await headers();
      const session = await auth.api.getSession({ headers: reqHeaders }).catch(() => null);
      if (session?.user?.id && session.user.id === room.hostId) {
        userRole = 'host';
      }
    }
  } catch {
    // Fallback gracefully for ephemeral/demo rooms
  }

  return (
    <WatchPartyRoom
      roomId={canonicalRoomId}
      initialRoomName={roomName}
      userRole={userRole}
    />
  );
}

export default function RoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="w-screen h-dvh bg-[#0a0a0a] flex flex-col items-center justify-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-[#e50914] flex items-center justify-center font-display font-bold text-white text-3xl border-2 border-white animate-pulse">
            T
          </div>
          <span className="text-white/60 text-sm font-bold uppercase tracking-widest">
            Loading Watch Party...
          </span>
        </div>
      }
    >
      <RoomContent params={params} />
    </Suspense>
  );
}
