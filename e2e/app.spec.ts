import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("Hoppin serves the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Hoppin");
  await expect(
    page.getByRole("heading", { level: 1, name: /Every angle,.*in one room/i }),
  ).toBeVisible();
});
test("web can reach the private backend", async ({ request }) => {
  const response = await request.get("/api/ready");
  if (
    !process.env.DATABASE_URL ||
    !process.env.S3_ENDPOINT ||
    !process.env.UPSTASH_REDIS_REST_URL ||
    !process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    expect(response.status()).toBe(503);
    return;
  }
  expect(await response.json()).toEqual({ status: "ready" });
});

test("account routes enforce the auth configuration", async ({ request }) => {
  if (!process.env.NEON_AUTH_BASE_URL) {
    expect((await request.get("/api/auth/get-session")).status()).toBe(503);
    expect((await request.get("/api/account")).status()).toBe(503);
    return;
  }
  const session = await request.get("/api/auth/get-session");
  expect(session.ok()).toBeTruthy();
  expect(await session.json()).toBeNull();
  expect((await request.get("/api/account")).status()).toBe(401);
});

test("managed Neon Auth sessions round-trip on a development branch", async ({
  request,
  baseURL,
}) => {
  test.skip(
    process.env.HOPPIN_AUTH_TEST !== "1",
    "Opt in with a disposable Neon development branch",
  );
  const email = `test-${randomUUID()}@example.com`;
  const password = randomUUID();
  const headers = {
    origin: new URL(baseURL ?? "http://localhost:3000").origin,
  };
  const signup = await request.post("/api/auth/sign-up/email", {
    data: { email, name: "Hoppin test", password },
    headers,
  });
  expect(signup.ok()).toBeTruthy();
  const session = await request.get("/api/auth/get-session");
  expect((await session.json()).user.email).toBe(email);
  const profile = await request.post("/api/account", { headers });
  expect(profile.ok()).toBeTruthy();
  expect((await profile.json()).user.email).toBe(email);
  const signout = await request.post("/api/auth/sign-out", {
    data: {},
    headers,
  });
  expect(signout.ok()).toBeTruthy();
  expect(await (await request.get("/api/auth/get-session")).json()).toBeNull();
  expect((await request.get("/api/account")).status()).toBe(401);
  const wrong = await request.post("/api/auth/sign-in/email", {
    data: { email, password: randomUUID() },
    headers,
  });
  expect(wrong.status()).toBeGreaterThanOrEqual(400);
  const signin = await request.post("/api/auth/sign-in/email", {
    data: { email, password },
    headers,
  });
  expect(signin.ok()).toBeTruthy();
  expect((await (await request.get("/api/account")).json()).user.email).toBe(
    email,
  );
  expect(
    (await request.post("/api/auth/sign-out", { data: {}, headers })).ok(),
  ).toBeTruthy();
});
