import { type APIRequestContext, expect, test } from "@playwright/test";

test("private temporary room lifecycle in separate browsers", async ({
  playwright,
  baseURL,
}) => {
  test.skip(
    process.env.HOPPIN_ROOM_TEST !== "1",
    "Requires migrated development database",
  );
  test.setTimeout(120000);
  const api = () =>
    playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: baseURL as string },
    });
  const owner = await api(),
    guest = await api();
  const post = (who: APIRequestContext, data: object) =>
    who.post("/api/rooms", { data });
  const create = {
    action: "create",
    cover: 0,
    duration: 0,
    name: "Private test",
    pin: "6701",
  };
  let code = "";
  try {
    expect((await post(guest, { ...create, duration: 3 })).status()).toBe(401);
    const result = await post(owner, create);
    expect(result.status()).toBe(200);
    code = (await result.json()).code;
    const read = (who: APIRequestContext) => who.get(`/api/rooms?code=${code}`);
    expect(await (await read(guest)).json()).toEqual({ state: "unknown" });
    const join = { action: "join", code, name: "Guest one", pin: create.pin };
    expect((await post(guest, { ...join, pin: "6789" })).status()).toBe(422);
    expect((await post(guest, join)).ok()).toBeTruthy();
    expect(await (await read(guest)).json()).toEqual({ state: "pending" });
    expect((await post(guest, { action: "close", code })).status()).toBe(403);
    const room = await (await read(owner)).json();
    expect(room.room.requests).toBe(1);
    const manage = {
      action: "access",
      member: room.members[0].id,
      code,
      role: "contributor",
    };
    expect((await post(guest, manage)).status()).toBe(403);
    expect((await post(owner, manage)).ok()).toBeTruthy();
    expect(await (await read(guest)).json()).toMatchObject({
      room: { name: create.name, role: "contributor", owner: false },
      members: [],
      events: [],
    });
    expect(
      (await post(owner, { ...manage, role: "viewer" })).ok(),
    ).toBeTruthy();
    expect((await (await read(guest)).json()).room.role).toBe("viewer");
    expect(
      (await post(owner, { action: "pin", code, pinned: true })).ok(),
    ).toBeTruthy();
    expect((await (await owner.get("/api/rooms")).json()).rooms[0].pinned).toBe(
      true,
    );
    expect(
      (await post(owner, { ...manage, role: "revoked" })).ok(),
    ).toBeTruthy();
    expect(await (await read(guest)).json()).toEqual({ state: "revoked" });
    expect((await post(guest, join)).status()).toBe(403);
    expect((await post(owner, { action: "close", code })).ok()).toBeTruthy();
    expect((await read(owner)).status()).toBe(404);
    code = "";
  } finally {
    if (code) await post(owner, { action: "close", code });
    await owner.dispose();
    await guest.dispose();
  }
});
