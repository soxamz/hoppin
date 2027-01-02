import { randomUUID } from "node:crypto";
import { sql } from "@hoppin/db";
import { expect, test } from "vitest";
import { command } from "../features/rooms/model";
import { mutateFiles } from "./media";
import { matches, protect } from "./room-credentials";
import { change, detail, library } from "./rooms";
import { services } from "./services";

test("room commands restrict retention, covers, codes and roles", () => {
  const create = {
    action: "create",
    duration: 0,
    cover: 0,
    name: "Trip",
    pin: "",
  };
  expect(command.safeParse(create).success).toBe(true);
  for (const invalid of [
    { duration: 4 },
    { cover: -1 },
    { name: "  " },
    { pin: "123" },
    { pin: "a123" },
  ]) {
    expect(command.safeParse({ ...create, ...invalid }).success).toBe(false);
  }
  expect(
    command.safeParse({
      action: "access",
      code: "aaaaaaaa",
      member: randomUUID(),
      role: "admin",
    }).success,
  ).toBe(false);
});
test("PINs use a separate salt and reject mismatches", async () => {
  const stored = await protect("0123");
  expect(stored).not.toEqual(await protect("0123"));
  expect(await matches("0123", stored)).toBe(true);
  expect(await matches("1243", stored)).toBe(false);
});
test.skipIf(process.env.HOPPIN_ROOM_TEST !== "1")(
  "owner isolation, cross-room denial and deadline checks in a rolled back transaction",
  async () => {
    expect(process.env.HOPPIN_ENV).toBe("development");
    const runtime = services();
    const db = runtime.db;
    const rollback = new Error("rollback test fixtures");
    const id = randomUUID();
    const host = {
      user: {
        id,
        email: `${id}@example.com`,
        emailVerified: true,
        name: "Test host",
      },
      tokens: new Map(),
    };
    const stranger = { user: null, tokens: new Map<string, string>() };
    const create = {
      action: "create",
      cover: 1,
      pin: "",
      duration: 3,
      name: "Test room",
    } as const;
    await expect(
      db.transaction(async (tx) => {
        // All operations use savepoints on this one connection, including rate limits.
        runtime.db = tx as unknown as typeof db;
        try {
          const a = await change(host, create, id);
          const b = await change(host, { ...create, duration: 0 }, id);
          const rooms = await library(host);
          expect(rooms.rooms).toHaveLength(2);
          expect(
            rooms.rooms.find((room) => room.code === a.code)?.expires,
          ).toBeNull();
          expect((await detail(stranger, a.code)).state).toBe("unknown");
          const request = await change(
            stranger,
            { action: "join", code: a.code, name: "Guest", pin: "" },
            id,
          );
          if (!request.cookie) throw new Error("Guest needs a credential");
          stranger.tokens.set(a.code, request.cookie.token);
          expect((await library(stranger)).pending).toEqual([a.code]);
          const current = await detail(host, a.code);
          if (current.state !== "active")
            throw new Error("Host must have access");
          const member = current.members[0].id;
          await expect(
            change(
              host,
              { action: "access", code: b.code, member, role: "viewer" },
              id,
            ),
          ).rejects.toMatchObject({ status: 409 });
          const temp = await change(host, { ...create, duration: 1 }, id);
          const code = temp.code;
          const visitor = await change(
            stranger,
            { action: "join", name: "Traveler", code, pin: "" },
            id,
          );
          if (!visitor.cookie) throw new Error("Missing grant");
          stranger.tokens.set(code, visitor.cookie.token);
          const data = await detail(host, code);
          if (data.state !== "active") throw new Error("Missing host");
          const contributor = data.members[0].id;
          await change(
            host,
            {
              action: "access",
              role: "contributor",
              member: contributor,
              code,
            },
            id,
          );
          const object = randomUUID();
          await tx.execute(sql`insert into asset_objects(id, room_id, size_bytes, mime_type)
            select ${object},id,1,'text/plain' from rooms where code=${code}`);
          await tx.execute(sql`insert into assets(room_id,object_id,file_name,uploader_id)
            select id,${object},'test.txt',${contributor} from rooms where code=${code}`);
          const reservation = {
            action: "reserve",
            code,
            name: "one.txt",
            size: 1,
          } as const;
          await tx.execute(
            sql`update asset_objects set size_bytes=536870912 where id=${object}`,
          );
          await expect(mutateFiles(host, reservation)).rejects.toMatchObject({
            status: 409,
          });
          await tx.execute(
            sql`update asset_objects set size_bytes=1 where id=${object}`,
          );
          await tx.execute(sql`insert into assets(room_id,object_id,file_name,uploader_id)
            select id,${object},'copy.txt',${contributor} from rooms cross join generate_series(1,199) where code=${code}`);
          await expect(mutateFiles(host, reservation)).rejects.toMatchObject({
            status: 409,
          });
          const keep = { action: "keep", code } as const;
          await expect(change(stranger, keep, id)).rejects.toMatchObject({
            status: 403,
          });
          await expect(change(host, keep, id)).rejects.toMatchObject({
            status: 409,
          });
          await change(
            stranger,
            { action: "retention", allow: true, code },
            id,
          );
          await change(
            stranger,
            { action: "retention", allow: false, code },
            id,
          );
          await expect(change(host, keep, id)).rejects.toMatchObject({
            status: 409,
          });
          await change(
            stranger,
            { action: "retention", allow: true, code },
            id,
          );
          await change(host, keep, id);
          await expect(detail(host, code)).resolves.toMatchObject({
            room: { expires: null },
          });
          await expect(
            change(stranger, { action: "retention", allow: false, code }, id),
          ).rejects.toMatchObject({ status: 403 });
          await change(host, { action: "close", code }, id);
          await tx.execute(
            sql`update rooms set created_at=now()-interval '2 hours',expires_at=now()-interval '1 hour' where code=${b.code} and owner_id=${id}`,
          );
          await expect(detail(host, b.code)).rejects.toMatchObject({
            status: 404,
          });
          await expect(
            change(host, { action: "pin", code: b.code, pinned: true }, id),
          ).rejects.toMatchObject({ status: 404 });
          expect((await library(host)).rooms.map((r) => r.code)).toEqual([
            a.code,
          ]);
        } finally {
          runtime.db = db;
        }
        throw rollback;
      }),
    ).rejects.toBe(rollback);
  },
  60000,
);
