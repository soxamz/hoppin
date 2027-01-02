import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { user } from "./profile";

export * from "./profile";

const id = () => uuid().defaultRandom().primaryKey();
const time = (name: string) => timestamp(name, { withTimezone: true });
const created = () => time("created_at").notNull().defaultNow();

export const roomType = pgEnum("room_type", ["temporary", "permanent"]);
export const roomStatus = pgEnum("room_status", ["active", "deleting"]);
export const rooms = pgTable(
  "rooms",
  {
    id: id(),
    code: text().notNull().unique(),
    name: text().notNull(),
    ownerId: text("owner_id").references(() => user.id),
    type: roomType().notNull().default("temporary"),
    status: roomStatus().notNull().default("active"),
    expiresAt: time("expires_at"),
    pinHash: text("pin_hash"),
    cover: integer().notNull().default(0),
    createdAt: created(),
  },
  (t) => [
    check(
      "room_retention",
      sql`(${t.type}='temporary' and ${t.expiresAt} is not null and ${t.expiresAt}>${t.createdAt}) or (${t.type}='permanent' and ${t.expiresAt} is null and ${t.ownerId} is not null)`,
    ),
    index("rooms_expiry").on(t.expiresAt),
    index("rooms_owner").on(t.ownerId),
  ],
);
const roomId = () =>
  uuid("room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" });
export const roomMembers = pgTable(
  "room_members",
  {
    id: id(),
    roomId: roomId(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    guestTokenHash: text("guest_token_hash").unique(),
    expiresAt: time("expires_at"),
    role: text().notNull(),
    displayName: text("display_name").notNull().default("Guest"),
    access: text().notNull().default("active"),
    pinnedAt: time("pinned_at"),
    allowRetention: boolean("allow_retention").notNull().default(false),
    createdAt: created(),
  },
  (t) => [
    check("member_access", sql`${t.access} in ('pending','active','revoked')`),
    index("member_user").on(t.userId),
    unique().on(t.roomId, t.userId),
    unique().on(t.roomId, t.id),
    check(
      "member_identity",
      sql`(${t.userId} is not null and ${t.guestTokenHash} is null) or (${t.userId} is null and ${t.guestTokenHash} is not null and ${t.expiresAt} is not null)`,
    ),
    check("member_role", sql`${t.role} in ('admin','contributor','viewer')`),
  ],
);
export const objects = pgTable(
  "asset_objects",
  {
    id: id(),
    roomId: roomId(),
    sha256: text(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    mimeType: text("mime_type").notNull(),
    metadata: jsonb().notNull().default({}),
    createdAt: created(),
  },
  (t) => [
    unique().on(t.roomId, t.id),
    unique().on(t.roomId, t.sha256),
    check("valid_sha256", sql`${t.sha256} ~ '^[a-f0-9]{64}$'`),
    check("positive_size", sql`${t.sizeBytes}>0`),
  ],
);
const objectId = () => uuid("object_id").notNull();
export const assets = pgTable(
  "assets",
  {
    id: id(),
    roomId: roomId(),
    objectId: objectId(),
    fileName: text("file_name").notNull(),
    reviewed: boolean().notNull().default(false),
    uploaderId: uuid("uploader_id"),
    createdAt: created(),
  },
  (t) => [
    foreignKey({
      columns: [t.roomId, t.objectId],
      foreignColumns: [objects.roomId, objects.id],
    }),
    foreignKey({
      columns: [t.roomId, t.uploaderId],
      foreignColumns: [roomMembers.roomId, roomMembers.id],
    }),
    index("gallery").on(t.roomId, t.createdAt),
  ],
);
export const jobStatus = pgEnum("job_status", [
  "queued",
  "running",
  "succeeded",
  "failed",
]);
export const jobs = pgTable(
  "processing_jobs",
  {
    id: id(),
    roomId: roomId(),
    objectId: objectId(),
    kind: text().notNull(),
    status: jobStatus().default("queued").notNull(),
    attempts: integer().notNull().default(0),
    updatedAt: time("updated_at").notNull().defaultNow(),
    createdAt: created(),
  },
  (t) => [
    foreignKey({
      columns: [t.roomId, t.objectId],
      foreignColumns: [objects.roomId, objects.id],
    }).onDelete("cascade"),
    unique().on(t.objectId, t.kind),
    index("job_dispatch").on(t.status, t.updatedAt),
  ],
);
export const faces = pgTable(
  "faces",
  {
    id: id(),
    roomId: roomId(),
    objectId: objectId(),
    model: text().notNull(),
    embedding: vector({ dimensions: 128 }).notNull(),
    createdAt: created(),
  },
  (t) => [
    foreignKey({
      columns: [t.roomId, t.objectId],
      foreignColumns: [objects.roomId, objects.id],
    }).onDelete("cascade"),
    index("faces_room_model").on(t.roomId, t.model),
  ],
);

export const roomActivity = pgTable(
  "room_activity",
  {
    id: id(),
    roomId: roomId(),
    message: text().notNull(),
    createdAt: created(),
  },
  (t) => [index("room_timeline").on(t.roomId, t.createdAt)],
);

export const roomAttempts = pgTable(
  "room_attempts",
  {
    key: text().primaryKey(),
    attempts: integer().notNull(),
    until: time("until").notNull(),
  },
  (t) => [index("attempt_expiry").on(t.until)],
);

// Keep the cleanup key after a room is purged. A previously issued PUT may still finish.
export const uploads = pgTable(
  "upload_reservations",
  {
    id: id(),
    roomId: uuid("room_id").notNull(),
    memberId: uuid("member_id").notNull(),
    name: text().notNull(),
    size: integer().notNull(),
    mime: text().notNull(),
    until: time("until").notNull(),
    cancelled: boolean().notNull().default(false),
    createdAt: created(),
  },
  (t) => [
    index("reservation_room").on(t.roomId),
    index("reservation_deadline").on(t.until),
  ],
);
