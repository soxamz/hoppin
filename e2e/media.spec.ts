import { type APIRequestContext, expect, test } from "@playwright/test";

test("private uploads, processing, attribution and revocation", async ({
  playwright,
  baseURL,
}) => {
  test.skip(
    process.env.HOPPIN_ROOM_TEST !== "1",
    "Requires development storage, migrations and worker",
  );
  test.setTimeout(155000);
  const api = () =>
    playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: baseURL as string },
    });
  const host = await api(),
    guest = await api();
  const path = "/api/rooms/media";
  let code = "";
  const room = (actor: APIRequestContext, data: object) =>
    actor.post("/api/rooms", { data: { code, ...data } });
  const post = (actor: APIRequestContext, data: object) =>
    actor.post(path, { data: { code, ...data } });
  const content = "A ticket to the coast for our family vacation on Friday.";
  const reserve = {
    action: "reserve",
    name: "Travel.txt",
    size: content.length,
  };
  async function transfer(actor: APIRequestContext, name: string) {
    const result = await post(actor, { ...reserve, name });
    expect(result.status()).toBe(200);
    const slot = await result.json();
    // Keep bearer URLs out of browser traces and assertion reports.
    const status = await fetch(slot.url, {
      method: "PUT",
      headers: { "If-None-Match": "*" },
      body: content,
      redirect: "error",
    }).then(
      (r) => r.status,
      () => 0,
    );
    expect(status).toBe(200);
    return { id: slot.id, action: "finish" };
  }
  try {
    const created = await room(host, {
      action: "create",
      name: "Synthetic collection",
      cover: 0,
      pin: "",
      duration: 0,
    });
    expect(created.status()).toBe(200);
    code = (await created.json()).code;
    const list = `${path}?code=${code}`;
    expect((await guest.get(list)).status()).toBe(403);
    expect(
      (
        await room(guest, { action: "join", name: "Test traveler", pin: "" })
      ).ok(),
    ).toBeTruthy();
    const data = await (await host.get(`/api/rooms?code=${code}`)).json();
    const permit = { action: "access", member: data.members[0].id };
    expect((await room(host, { ...permit, role: "viewer" })).ok()).toBeTruthy();
    expect((await post(guest, reserve)).status()).toBe(403);
    expect((await post(host, { ...reserve, size: 33554433 })).status()).toBe(
      400,
    );
    expect((await post(host, { ...reserve, name: "wrong.svg" })).status()).toBe(
      415,
    );
    const wrong = await transfer(host, "wrong.jpg");
    expect((await post(host, wrong)).status()).toBe(422);
    expect(
      (await post(host, { ...wrong, action: "cancel" })).ok(),
    ).toBeTruthy();
    expect((await post(host, wrong)).status()).toBe(409);
    expect(
      (await room(host, { ...permit, role: "contributor" })).ok(),
    ).toBeTruthy();
    const first = await transfer(host, "Travel.txt");
    expect((await post(guest, first)).status()).toBe(409);
    expect((await post(host, first)).ok()).toBeTruthy();
    expect((await post(host, first)).status()).toBe(409);
    const copy = await transfer(guest, "Travel copy.txt");
    expect((await post(guest, copy)).ok()).toBeTruthy();
    const files = async () => (await (await host.get(list)).json()).files;
    await expect
      .poll(async () => (await files())[0].reason, {
        timeout: 55000,
        intervals: [1200, 2000, 3000],
      })
      .toBe("Identical file");
    const [second, original] = await files();
    expect(second.match).toBe(original.id);
    const download = `${list}&id=${original.id}`;
    expect(await (await guest.get(download)).text()).toBe(content);
    const partial = await guest.get(download, {
      headers: { Range: "bytes=0-3" },
    });
    expect(partial.status()).toBe(206);
    expect(await partial.text()).toBe(content.slice(0, 4));
    expect(
      (await guest.get(download, { headers: { Range: "bytes=9-3" } })).status(),
    ).toBe(416);
    expect(
      (await post(guest, { action: "remove", id: original.id })).status(),
    ).toBe(403);
    expect(
      (await post(host, { action: "review", id: second.id })).ok(),
    ).toBeTruthy();
    expect((await files())[0].reviewed).toBe(true);
    expect(
      (await post(guest, { action: "remove", id: second.id })).ok(),
    ).toBeTruthy();
    expect(await (await host.get(download)).text()).toBe(content);
    const pending = await transfer(guest, "Later.txt");
    expect(
      (await room(host, { ...permit, role: "revoked" })).ok(),
    ).toBeTruthy();
    expect((await post(guest, pending)).status()).toBe(403);
    expect((await guest.get(download)).status()).toBe(404);
    expect((await guest.get(list)).status()).toBe(403);
    expect(
      (await post(host, { action: "remove", id: original.id })).ok(),
    ).toBeTruthy();
    expect(await files()).toHaveLength(0);
  } finally {
    if (code) await room(host, { action: "close" });
    await host.dispose();
    await guest.dispose();
  }
});
