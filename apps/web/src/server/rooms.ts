import { schema, sql } from "@hoppin/db";
import type {
  Change,
  Command,
  Detail,
  Library,
  Member,
  Room,
} from "@/features/rooms/model";
import { digest, grant, locator, matches, protect } from "./room-credentials";
import { services } from "./services";

type Db = ReturnType<typeof services>["db"];
export type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Identity = {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
  } | null;
  tokens: Map<string, string>;
};
export class RoomError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function denied(): never {
  throw new RoomError(403, "You don’t have access to this room.");
}
function closed(): never {
  throw new RoomError(404, "This room has closed or the code is incorrect.");
}
export const live = sql`r.status='active' and (r.expires_at is null or r.expires_at>clock_timestamp())`;
export const valid = sql`(m.expires_at is null or m.expires_at>clock_timestamp())`;
export const owner = sql`(case when r.owner_id is null then m.user_id is null and m.role='admin' else m.user_id is not null and r.owner_id=m.user_id end)`;
export function identity(ctx: Identity) {
  if (ctx.user) return sql`m.user_id=${ctx.user.id}`;
  const hashes = Array.from(ctx.tokens.values(), digest);
  return hashes.length
    ? sql`m.guest_token_hash in (${sql.join(
        hashes.map((h) => sql`${h}`),
        sql`,`,
      )})`
    : sql`false`;
}
const summary = sql`r.code,r.name,r.cover,r.expires_at as expires,r.created_at as created,
 ${owner} as owner,m.role,m.allow_retention as "allowRetention",(m.pinned_at is not null) as pinned,(r.pin_hash is not null) as locked,
 (select count(*)::int from room_members x where x.room_id=r.id and x.access='active' and (x.expires_at is null or x.expires_at>clock_timestamp())) as count,
 case when ${owner} then (select count(*)::int from room_members x where x.room_id=r.id and x.access='pending' and (x.expires_at is null or x.expires_at>clock_timestamp())) else 0 end as requests`;
async function events(tx: Transaction, ctx: Identity, code?: string) {
  const rows =
    await tx.execute<Change>(sql`select a.id,a.message,r.code,a.created_at as created from room_activity a
 join rooms r on r.id=a.room_id join room_members m on m.room_id=r.id
 where ${identity(ctx)} and ${live} and ${valid} and m.access='active' and ${owner}
 ${code ? sql`and r.code=${code}` : sql``} order by a.created_at desc limit 60`);
  return [...rows];
}
export async function library(ctx: Identity): Promise<Library> {
  if (!ctx.user && !ctx.tokens.size)
    return { rooms: [], events: [], pending: [] };
  return services().db.transaction(async (tx) => {
    const rows =
      await tx.execute<Room>(sql`select ${summary} from rooms r join room_members m on m.room_id=r.id
 where ${identity(ctx)} and ${live} and ${valid} and m.access='active'
 order by m.pinned_at desc nulls last,r.created_at desc`);
    const pending = await tx.execute<{
      code: string;
    }>(sql`select r.code from rooms r join room_members m on m.room_id=r.id
 where ${identity(ctx)} and ${live} and ${valid} and m.access='pending' order by m.created_at desc`);
    return {
      pending: pending.map((entry) => entry.code),
      rooms: [...rows],
      events: rows.length ? await events(tx, ctx) : [],
    };
  });
}
export async function detail(ctx: Identity, code: string): Promise<Detail> {
  return services().db.transaction(async (tx) => {
    const [row] = await tx.execute<
      Room & { access: string }
    >(sql`select ${summary},m.access from rooms r join room_members m on m.room_id=r.id
 where r.code=${code} and ${identity(ctx)} and ${live} and ${valid} for share of r,m`);
    if (!row) {
      const [found] = await tx.execute(
        sql`select 1 from rooms r where r.code=${code} and ${live}`,
      );
      if (!found) closed();
      return { state: "unknown" as const };
    }
    const { access, ...room } = row;
    if (access !== "active")
      return {
        state:
          access === "pending" ? ("pending" as const) : ("revoked" as const),
      };
    if (!room.owner)
      return { state: "active" as const, room, members: [], events: [] };
    const members =
      await tx.execute<Member>(sql`select m.id,m.display_name as name,m.role,m.access,m.allow_retention as "allowRetention",m.created_at as created
 from room_members m join rooms r on r.id=m.room_id where r.code=${code} and ${live} and ${valid}
 and not ${owner} and m.access!='revoked' order by m.access desc,m.created_at desc`);
    return {
      state: "active" as const,
      room,
      members: [...members],
      events: await events(tx, ctx, code),
    };
  });
}

async function limit(key: string, maximum: number) {
  const db = services().db;
  const [row] = await db.execute<{
    attempts: number;
  }>(sql`insert into room_attempts (key,attempts,until)
 values (${digest(key)},1,now()+interval '1 minute')
 on conflict (key) do update set attempts=case when room_attempts.until<=now() then 1 else room_attempts.attempts+1 end,
 until=case when room_attempts.until<=now() then excluded.until else room_attempts.until end returning attempts`);
  if (row.attempts > maximum)
    throw new RoomError(429, "Too many attempts. Try again in a minute.");
  if (row.attempts === 1)
    await db.execute(sql`delete from room_attempts where until<now()`);
}
export function record(tx: Transaction, roomId: string, message: string) {
  return tx.insert(schema.roomActivity).values({ roomId, message });
}
async function addMember(
  tx: Transaction,
  ctx: Identity,
  roomId: string,
  name: string,
  admin: boolean,
  expiresAt: Date | null,
) {
  const token = ctx.user ? null : grant();
  const until = ctx.user
    ? null
    : new Date(
        Math.min(expiresAt?.getTime() ?? Infinity, Date.now() + 7 * 86400000),
      );
  if (!admin && ctx.user) {
    const { id, name, email, emailVerified } = ctx.user;
    await tx
      .insert(schema.user)
      .values({ id, name, email, emailVerified })
      .onConflictDoNothing();
  }
  await tx.insert(schema.roomMembers).values({
    roomId,
    userId: ctx.user?.id,
    guestTokenHash: token ? digest(token) : null,
    expiresAt: until,
    role: admin ? "admin" : "viewer",
    displayName: name,
    access: admin ? "active" : "pending",
  });
  await record(tx, roomId, admin ? "Room created" : `${name} requested access`);
  return token && until ? { token, until } : null;
}
export async function change(ctx: Identity, body: Command, source: string) {
  const db = services().db;
  if (body.action === "create") {
    if (body.duration === 3 && !ctx.user)
      throw new RoomError(401, "Sign in to create a permanent room.");
    await limit(`create:${ctx.user?.id ?? source}`, 12);
    const pinHash = body.pin ? await protect(body.pin) : null;
    const expiresAt =
      body.duration === 3
        ? null
        : new Date(Date.now() + [1, 3, 7][body.duration] * 86400000);
    return db.transaction(async (tx) => {
      const code = locator();
      if (ctx.user) {
        const { id, name, email, emailVerified } = ctx.user;
        await tx
          .insert(schema.user)
          .values({ id, name, email, emailVerified })
          .onConflictDoNothing();
      }
      const [room] = await tx
        .insert(schema.rooms)
        .values({
          name: body.name,
          code,
          ownerId: ctx.user?.id,
          type: expiresAt ? "temporary" : "permanent",
          expiresAt,
          cover: body.cover,
          pinHash,
        })
        .returning({ id: schema.rooms.id });
      const cookie = await addMember(
        tx,
        ctx,
        room.id,
        ctx.user?.name || "Host",
        true,
        expiresAt,
      );
      return { code, cookie };
    });
  }
  const { code } = body;
  if (body.action === "join") {
    await limit(`join:${ctx.user?.id ?? source}`, 24);
    await limit(`entry:${code}`, 10);
  }
  return db.transaction(async (tx) => {
    const [room] = await tx.execute<{
      id: string;
      hash: string | null;
      deadline: string | null;
    }>(
      sql`select id,pin_hash as hash,expires_at as deadline from rooms r where code=${code} and ${live} for update`,
    );
    if (!room) closed();
    const [me] = await tx.execute<{
      id: string;
      owner: boolean;
      access: string;
      name: string;
    }>(
      sql`select m.id,${owner} as owner,m.access,m.display_name as name from room_members m join rooms r on r.id=m.room_id where r.id=${room.id} and ${identity(ctx)} and ${valid} and ${live}`,
    );
    if (body.action === "join" && !me) {
      if (room.hash && (!body.pin || !(await matches(body.pin, room.hash))))
        throw new RoomError(422, "Enter the correct room PIN.");
      const cookie = await addMember(
        tx,
        ctx,
        room.id,
        body.name,
        false,
        room.deadline ? new Date(room.deadline) : null,
      );
      return { code, cookie };
    }
    if (!me || me.access === "revoked") denied();
    if (body.action === "join") return { code, cookie: null };
    if (body.action === "retention") {
      if (me.access !== "active" || !room.deadline || me.owner) denied();
      await tx.execute(
        sql`update room_members set allow_retention=${body.allow} where room_id=${room.id} and id=${me.id}`,
      );
      await record(
        tx,
        room.id,
        me.name +
          (body.allow
            ? " agreed to permanent storage"
            : " withdrew storage permission"),
      );
    } else if (body.action === "keep") {
      if (!me.owner || !ctx.user || !room.deadline) denied();
      const [updated] =
        await tx.execute(sql`update rooms r set type='permanent',expires_at=null
        where r.id=${room.id} and r.owner_id=${ctx.user.id} and ${live}
        and not exists(select 1 from upload_reservations where room_id=r.id and not cancelled and until>clock_timestamp())
        and not exists(select 1 from assets a left join room_members u on a.room_id=u.room_id and a.uploader_id=u.id where a.room_id=r.id and (u.id is null or (u.id<>${me.id} and (u.access!='active' or not u.allow_retention or u.expires_at<=clock_timestamp()))))
        returning id`);
      if (!updated)
        throw new RoomError(
          409,
          "Finish pending uploads and get permission from every contributor with files before keeping this room.",
        );
      await record(tx, room.id, "Room kept permanently");
    } else if (body.action === "leave") {
      if (me.owner) denied();
      await tx.execute(
        sql`update room_members set access='revoked',pinned_at=null where id=${me.id} and room_id=${room.id}`,
      );
      await record(tx, room.id, `${me.name} left`);
    } else if (me.access !== "active") denied();
    else if (body.action === "pin") {
      await tx.execute(
        sql`update room_members set pinned_at=${body.pinned ? sql`now()` : sql`null`} where id=${me.id} and room_id=${room.id}`,
      );
    } else if (!me.owner) denied();
    else if (body.action === "close") {
      await tx.execute(
        sql`update rooms set status='deleting' where id=${room.id}`,
      );
    } else {
      const [target] = await tx.execute<{
        name: string;
      }>(sql`update room_members m set
 access=${body.role === "revoked" ? "revoked" : "active"}, role=${body.role === "revoked" ? "viewer" : body.role}
 where m.room_id=${room.id} and m.id=${body.member} and m.id<>${me.id} and m.role<>'admin' and m.access!='revoked' and ${valid}
 returning m.display_name as name`);
      if (!target)
        throw new RoomError(409, "That member is no longer available.");
      await record(
        tx,
        room.id,
        body.role === "revoked"
          ? `${target.name} lost access`
          : `${target.name} is now a ${body.role}`,
      );
    }
    return { code, cookie: null };
  });
}
