import { randomUUID } from "node:crypto";
import { sql } from "@hoppin/db";
import { expect, test } from "vitest";
import { command } from "../features/rooms/model";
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
