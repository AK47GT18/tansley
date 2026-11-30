import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';

export function getLivekitRoomService() {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const url = process.env.LIVEKIT_URL;

  if (!apiKey || !apiSecret || !url) {
    throw new Error('LIVEKIT_API_KEY, LIVEKIT_API_SECRET, and LIVEKIT_URL must be set');
  }

  return new RoomServiceClient(
    `https://${url.replace('wss://', '').replace('ws://', '')}`,
    apiKey,
    apiSecret,
  );
}

/** Generate a scoped participant token for a room */
export async function generateLivekitToken({
  roomName,
  participantIdentity,
  participantName,
  canPublish = true,
  canSubscribe = true,
  canPublishData = true,
}: {
  roomName: string;
  participantIdentity: string;
  participantName: string;
  canPublish?: boolean;
  canSubscribe?: boolean;
  canPublishData?: boolean;
}): Promise<string> {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!apiKey || !apiSecret) {
    throw new Error('LIVEKIT_API_KEY and LIVEKIT_API_SECRET must be set');
  }

  const at = new AccessToken(
    apiKey,
    apiSecret,
    {
      identity: participantIdentity,
      name: participantName,
      ttl: '1h',
    },
  );

  at.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish,
    canSubscribe,
    canPublishData,
  });

  return await at.toJwt();
}

/** Derive a deterministic LiveKit room name from an application room ID */
export function livekitRoomName(roomId: string): string {
  return `lk_room_${roomId}`;
}
