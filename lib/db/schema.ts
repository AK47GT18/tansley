import {
  pgTable,
  text,
  varchar,
  timestamp,
  boolean,
  integer,
  real,
  jsonb,
  pgEnum,
} from 'drizzle-orm/pg-core';

// ─── Enums ────────────────────────────────────────────────────────────────────
export const roomStatusEnum = pgEnum('room_status', ['waiting', 'active', 'ended']);
export const roomVisibilityEnum = pgEnum('room_visibility', ['public', 'private', 'invite_only']);
export const memberRoleEnum = pgEnum('member_role', ['host', 'co_host', 'viewer']);
export const memberStatusEnum = pgEnum('member_status', ['active', 'left', 'kicked', 'banned']);
export const mediaSourceTypeEnum = pgEnum('media_source_type', ['youtube', 'hosted', 'livekit']);
export const mediaAssetStatusEnum = pgEnum('media_asset_status', ['uploading', 'processing', 'ready', 'error']);
export const playbackStatusEnum = pgEnum('playback_status', ['idle', 'playing', 'paused', 'ended', 'error']);
export const sessionStatusEnum = pgEnum('session_status', ['active', 'ended']);

// ─── Better Auth Tables ───────────────────────────────────────────────────────
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
});

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ─── Rooms ────────────────────────────────────────────────────────────────────
export const rooms = pgTable('rooms', {
  id: text('id').primaryKey(),
  slug: varchar('slug', { length: 32 }).notNull().unique(),
  hostId: text('host_id')
    .notNull()
    .references(() => user.id),
  name: varchar('name', { length: 128 }).notNull(),
  description: text('description'),
  status: roomStatusEnum('status').default('waiting').notNull(),
  visibility: roomVisibilityEnum('visibility').default('invite_only').notNull(),
  settings: jsonb('settings').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ─── Room Members ─────────────────────────────────────────────────────────────
export const roomMembers = pgTable('room_members', {
  id: text('id').primaryKey(),
  roomId: text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  role: memberRoleEnum('role').default('viewer').notNull(),
  status: memberStatusEnum('status').default('active').notNull(),
  joinedAt: timestamp('joined_at').defaultNow().notNull(),
  leftAt: timestamp('left_at'),
});

// ─── Room Sessions (LiveKit) ───────────────────────────────────────────────────
export const roomSessions = pgTable('room_sessions', {
  id: text('id').primaryKey(),
  roomId: text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  livekitRoomName: varchar('livekit_room_name', { length: 128 }).notNull(),
  status: sessionStatusEnum('status').default('active').notNull(),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  endedAt: timestamp('ended_at'),
});

// ─── Invitations ──────────────────────────────────────────────────────────────
export const invitations = pgTable('invitations', {
  id: text('id').primaryKey(),
  roomId: text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  maxUses: integer('max_uses').default(1).notNull(),
  uses: integer('uses').default(0).notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  revoked: boolean('revoked').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ─── Media Assets ─────────────────────────────────────────────────────────────
export const mediaAssets = pgTable('media_assets', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id),
  title: varchar('title', { length: 255 }).notNull(),
  sourceType: mediaSourceTypeEnum('source_type').notNull(),
  storageKey: text('storage_key'),
  externalRef: text('external_ref'),
  mimeType: varchar('mime_type', { length: 128 }),
  durationSeconds: real('duration_seconds'),
  sizeBytes: integer('size_bytes'),
  thumbnailKey: text('thumbnail_key'),
  status: mediaAssetStatusEnum('status').default('uploading').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ─── Playback Sessions ────────────────────────────────────────────────────────
export const playbackSessions = pgTable('playback_sessions', {
  id: text('id').primaryKey(),
  roomId: text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  mediaId: text('media_id').references(() => mediaAssets.id),
  revision: integer('revision').default(0).notNull(),
  status: playbackStatusEnum('status').default('idle').notNull(),
  position: real('position').default(0).notNull(),
  rate: real('rate').default(1.0).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ─── Playback Events (capped audit log) ───────────────────────────────────────
export const playbackEvents = pgTable('playback_events', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .notNull()
    .references(() => playbackSessions.id, { onDelete: 'cascade' }),
  actorId: text('actor_id').references(() => user.id),
  eventType: varchar('event_type', { length: 32 }).notNull(),
  revision: integer('revision').notNull(),
  payload: jsonb('payload').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ─── Chat Messages ────────────────────────────────────────────────────────────
export const chatMessages = pgTable('chat_messages', {
  id: text('id').primaryKey(),
  roomId: text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  senderId: text('sender_id')
    .notNull()
    .references(() => user.id),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
