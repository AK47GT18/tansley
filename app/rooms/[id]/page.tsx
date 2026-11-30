import { Suspense } from 'react';
import WatchPartyRoom from '@/components/room/WatchPartyRoom';

export const metadata = {
  title: 'Watch Party Room — Tansley',
  description: 'Live synchronized watch party room',
};

async function RoomContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <WatchPartyRoom
      roomId={id}
      initialRoomName={`Watch Party #${id.slice(0, 10)}`}
      userRole="host"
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
        <div className="w-screen h-screen bg-[#0a0a0a] flex flex-col items-center justify-center gap-4">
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
