import { auth } from '@/lib/auth';
import { generateLivekitToken, livekitRoomName } from '@/lib/livekit/server';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: roomId } = await params;
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);

  let guestName: string | undefined;
  try {
    const body = await req.json();
    if (typeof body?.guestName === 'string' && body.guestName.trim()) {
      guestName = body.guestName.trim().slice(0, 40);
    }
  } catch {
    // Optional body
  }

  const participantIdentity = session?.user?.id ?? `guest-${crypto.randomUUID().slice(0, 8)}`;
  const participantName = session?.user?.name ?? session?.user?.email ?? guestName ?? 'Couch Guest';
  const lkRoom = livekitRoomName(roomId);

  const token = await generateLivekitToken({
    roomName: lkRoom,
    participantIdentity,
    participantName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return NextResponse.json({
    token,
    url: process.env.LIVEKIT_URL,
    roomName: lkRoom,
    identity: participantIdentity,
    name: participantName,
  });
}
