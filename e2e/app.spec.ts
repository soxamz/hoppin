import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { connect, eq, schema } from "../packages/db/src";

test("Hoppin serves the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Hoppin");
  await expect(page.getByRole("heading")).toBeVisible();
});
test("web can reach the private backend", async ({ request }) => {
  const response = await request.get("/api/ready");
  expect(await response.json()).toEqual({ status: "ready" });
  const session = await request.get("/api/auth/get-session");
  expect(session.ok()).toBeTruthy();
  expect(await session.json()).toBeNull();
});

test("account sessions round-trip through Postgres", async ({ request }) => {
  process.loadEnvFile(".env");
  const url = process.env.DATABASE_URL;
  if (!url || new URL(url).hostname !== "127.0.0.1")
    throw new Error("Local database required");
  const db = connect(url);
  const email = `test-${randomUUID()}@example.com`;
  try {
    const signup = await request.post("/api/auth/sign-up/email", {
      data: { email, name: "Hoppin test", password: randomUUID() },
      headers: { origin: "http://localhost:3000" },
    });
    expect(signup.ok()).toBeTruthy();
    const session = await request.get("/api/auth/get-session");
    expect((await session.json()).user.email).toBe(email);
    const signout = await request.post("/api/auth/sign-out", {
      data: {},
      headers: { origin: "http://localhost:3000" },
    });
    expect(signout.ok()).toBeTruthy();
    expect(
      await (await request.get("/api/auth/get-session")).json(),
    ).toBeNull();
  } finally {
    try {
      await db.delete(schema.user).where(eq(schema.user.email, email));
    } finally {
      await db.$client.end();
    }
  }
});
