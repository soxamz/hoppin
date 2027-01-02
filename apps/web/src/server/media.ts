import { randomUUID } from "node:crypto";
import { schema, sql } from "@hoppin/db";
import { originalKey } from "@hoppin/storage";
import {
  type Asset,
  capacity,
  fileMime,
  type MediaCommand,
} from "../features/rooms/files";
import { matchesType } from "./file-signature";
import {
  type Identity,
  identity,
  live,
  owner,
  RoomError,
  record,
  type Transaction,
  valid,
} from "./rooms";
import { services } from "./services";

async function access(
  tx: Transaction,
  ctx: Identity,
  code: string,
  write = false,
) {
  const [me] = await tx.execute<{
    room: string;
    member: string;
    host: boolean;
    name: string;
    role: string;
    deadline: string | null;
  }>(sql`select r.id room,m.id member,m.display_name name,m.role,${owner} host,least(m.expires_at,r.expires_at) deadline from rooms r join room_members m on r.id=m.room_id
 where r.code=${code} and ${identity(ctx)} and ${live} and ${valid} and m.access='active' ${write ? sql`for update of r` : sql`for share of r`}`);
  if (!me)
    throw new RoomError(403, "This room is closed or your access has ended.");
  return me;
}
type Seat = Awaited<ReturnType<typeof access>>;
function contributor(me: Seat) {
  if (!me.host && me.role !== "contributor")
    throw new RoomError(403, "Contributor access is required.");
}
export async function listFiles(ctx: Identity, code: string) {
  return services().db.transaction(async (tx) => {
    const me = await access(tx, ctx, code);
    const files =
      await tx.execute<Asset>(sql`select a.id,a.file_name as name,o.size_bytes::int size,o.mime_type mime,coalesce(u.display_name,'Guest') as "by",a.uploader_id=${me.member} as mine,a.created_at created,a.reviewed,
 case when j.status='succeeded' then coalesce(k.status::text,'succeeded') else coalesce(j.status::text,'succeeded') end as status, (o.metadata ? 'thumb') as thumbnail,
 peer.id as match,case when peer.object_id=o.id then 'Identical file' when peer.id is not null then 'Similar content' end as reason
 from assets a join asset_objects o on a.room_id=o.room_id and a.object_id=o.id
 left join processing_jobs j on j.room_id=o.room_id and j.object_id=o.id and j.kind='sha256'
 left join processing_jobs k on k.room_id=o.room_id and k.object_id=o.id and k.kind='organize'
 left join room_members u on u.room_id=a.room_id and u.id=a.uploader_id
 left join lateral (select b.id,b.object_id from assets b where b.room_id=a.room_id and b.id<>a.id and
 ((b.object_id=o.id and (b.created_at,b.id)<(a.created_at,a.id)) or b.object_id::text=o.metadata->>'similar')
 order by (b.object_id=o.id) desc,b.created_at limit 1) peer on true
 where a.room_id=${me.room} order by a.created_at desc,a.id desc`);
    return { files: [...files], used: files.reduce((n, a) => n + a.size, 0) };
  });
}
export async function fileResponse(
  ctx: Identity,
  code: string,
  id: string,
  mode: string,
  range: string | null,
) {
  const { db, storage } = services();
  // One snapshot for the grant and file. Avoid extra round trips on each thumbnail.
  const [file] = await db.execute<{
    room: string;
    object: string;
    name: string;
    mime: string;
    size: number;
    thumb: string | null;
  }>(sql`select r.id as room, a.object_id as object,a.file_name as name,o.mime_type mime,
    o.size_bytes::int as size,case when ${mode === "thumb"} then o.metadata->>'thumb' end thumb
    from rooms r join room_members m on m.room_id=r.id
    join assets a on a.room_id=r.id join asset_objects o on o.id=a.object_id and o.room_id=r.id
    where r.code=${code} and a.id=${id} and ${identity(ctx)} and ${live} and ${valid} and m.access='active'`);
  if (!file) throw new RoomError(404, "File unavailable.");
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  if (mode === "thumb" && file.thumb) {
    headers.set("Content-Type", "image/webp");
    return new Response(Buffer.from(file.thumb, "base64"), { headers });
  }
  const inline = mode !== "download" && /^(image|video)\//.test(file.mime);
  headers.set(
    "Content-Disposition",
    inline
      ? "inline"
      : `attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/'/g, "%27")}`,
  );
  headers.set("Content-Type", inline ? file.mime : "application/octet-stream");
  headers.set("Accept-Ranges", "bytes");
  if (range) {
    const parts = /^bytes=(\d+)-(\d*)$/.exec(range);
    if (
      !parts ||
      Number(parts[1]) >= file.size ||
      (parts[2] && Number(parts[1]) > Number(parts[2]))
    ) {
      headers.set("Content-Range", `bytes */${file.size}`);
      return new Response(null, { status: 416, headers });
    }
  }
  const stream = await storage.open(
    originalKey(file.room, file.object),
    range ?? undefined,
  );
  if (stream.ContentRange) headers.set("Content-Range", stream.ContentRange);
  if (stream.ContentLength !== undefined)
    headers.set("Content-Length", String(stream.ContentLength));
  return new Response(stream.Body?.transformToWebStream(), {
    headers,
    status: stream.ContentRange ? 206 : 200,
  });
}
async function reserve(
  tx: Transaction,
  me: Seat,
  body: Extract<MediaCommand, { action: "reserve" }>,
) {
  contributor(me);
  const mime = fileMime(body.name);
  if (!mime || (mime.startsWith("text/") && body.size > 1048576))
    throw new RoomError(
      415,
      "Choose a supported format. Text files can be up to 1 MB.",
    );
  const [usage] = await tx.execute<{
    used: string;
    count: number;
  }>(sql`select sum(size) used,count(*)::int count from (
 select o.size_bytes as size from assets a join asset_objects o on o.id=a.object_id and o.room_id=a.room_id where a.room_id=${me.room}
 union all select size from upload_reservations where room_id=${me.room} and until>now() and size>0) x`);
  if (Number(usage.used) + body.size > capacity || usage.count >= 200)
    throw new RoomError(409, "This room holds up to 200 files or 512 MB.");
  const id = randomUUID();
  const until = new Date(
    Math.min(
      Date.now() + 300000,
      me.deadline ? new Date(me.deadline).getTime() : Infinity,
    ),
  );
  if (until.getTime() < Date.now() + 5000)
    throw new RoomError(409, "The room closes too soon to upload.");
  await tx.insert(schema.uploads).values({
    id,
    roomId: me.room,
    memberId: me.member,
    name: body.name,
    size: body.size,
    mime,
    until,
  });
  const url = await services().storage.upload(
    originalKey(me.room, id),
    until,
    body.size,
  );
  const signed = new URL(url).searchParams
    .get("X-Amz-SignedHeaders")
    ?.split(";");
  if (!signed?.includes("content-length") || !signed.includes("if-none-match"))
    throw new RoomError(503, "Upload signing unavailable.");
  return { id, url };
}
async function slot(tx: Transaction, me: Seat, id: string) {
  contributor(me);
  const [row] = await tx.execute<{ size: number; mime: string; name: string }>(
    sql`select size,mime,name from upload_reservations where room_id=${me.room} and member_id=${me.member} and id=${id} and until>clock_timestamp() and not cancelled`,
  );
  if (!row) throw new RoomError(409, "Upload expired. Please retry.");
  return row;
}
export async function mutateFiles(ctx: Identity, body: MediaCommand) {
  const { db, storage } = services();
  if (body.action === "finish") {
    const { id, code } = body;
    const { key, mime, size } = await db.transaction(async (tx) => {
      const me = await access(tx, ctx, code);
      return { ...(await slot(tx, me, id)), key: originalKey(me.room, id) };
    });
    const info = await storage.inspect(key);
    if (info.ContentLength !== size)
      throw new RoomError(422, "The file size changed.");
    const stream = await storage.open(
      key,
      mime.startsWith("text/") ? undefined : "bytes=0-511",
    );
    if (
      !stream.Body ||
      !matchesType(mime, await stream.Body.transformToByteArray())
    )
      throw new RoomError(422, "File contents don’t match its format.");
  }
  return db.transaction(async (tx) => {
    const me = await access(tx, ctx, body.code, true);
    if (body.action === "reserve") return reserve(tx, me, body);
    const { id } = body;
    if (body.action === "cancel") {
      await tx.execute(
        sql`update upload_reservations set cancelled=true where id=${id} and member_id=${me.member} and room_id=${me.room}`,
      );
    } else if (body.action === "finish") {
      const item = await slot(tx, me, id);
      await tx.insert(schema.objects).values({
        id,
        roomId: me.room,
        sizeBytes: item.size,
        mimeType: item.mime,
      });
      await tx.insert(schema.assets).values({
        roomId: me.room,
        objectId: id,
        fileName: item.name,
        uploaderId: me.member,
      });
      await tx
        .insert(schema.jobs)
        .values(
          (item.mime.startsWith("video/")
            ? ["sha256"]
            : ["sha256", "organize"]
          ).map((kind) => ({ roomId: me.room, objectId: id, kind })),
        );
      await tx.execute(
        sql`update upload_reservations set cancelled=true,size=0,name='',mime='' where id=${id} and room_id=${me.room}`,
      );
      await record(tx, me.room, `${me.name} added ${item.name}`);
    } else {
      const [file] = await tx.execute<{
        object: string;
        name: string;
        uploader: string;
      }>(
        sql`select object_id as object,file_name as name,uploader_id as uploader from assets where room_id=${me.room} and id=${id}`,
      );
      if (!file || (!me.host && file.uploader !== me.member))
        throw new RoomError(
          403,
          "Only the host or uploader can change this file.",
        );
      if (body.action === "review") {
        await tx.execute(
          sql`update assets set reviewed=true where id=${id} and room_id=${me.room}`,
        );
      } else {
        await tx.execute(
          sql`delete from assets where id=${id} and room_id=${me.room}`,
        );
        const [removed] = await tx.execute(
          sql`delete from asset_objects o where id=${file.object} and room_id=${me.room} and not exists(select 1 from assets a where a.room_id=o.room_id and a.object_id=o.id) returning id`,
        );
        if (removed)
          await tx
            .insert(schema.uploads)
            .values({
              id: file.object,
              roomId: me.room,
              memberId: me.member,
              name: "",
              size: 0,
              mime: "",
              until: new Date(),
              cancelled: true,
            })
            .onConflictDoNothing();
        await record(tx, me.room, `${me.name} removed ${file.name}`);
      }
    }
    return { ok: true };
  });
}
