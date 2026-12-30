import { expect, test } from "@playwright/test";

for (const width of [320, 820, 1440]) {
  test(`guest workspace and invitation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.route("**/api/account", (route) =>
      route.fulfill({ status: 401, json: {} }),
    );
    await page.route("**/api/rooms", (route) =>
      route.fulfill({ json: { rooms: [], events: [], pending: ["1234abcd"] } }),
    );
    await page.goto("/sign-in");
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByText("Continue as guest")).toHaveCount(0);
    await expect(page.locator('header a[href="/rooms"]')).toHaveCount(0);
    await page.goto("/rooms");
    await expect(page.getByText("Waiting for approval")).toBeVisible();
    await page.getByText("Create room").click();
    await page.getByLabel("Room name").fill("Mountain air");
    await page.getByRole("button", { name: "Next cover" }).click();
    await expect(page.locator(".sceneControls")).toContainText("Tokyo");
    await page.getByRole("switch").click();
    await page.getByLabel("Room PIN").fill("1234");
    await page.getByRole("button", { name: "Permanent" }).click();
    await expect(page.getByLabel("Room PIN")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBe(true);
    await page.getByText("Sign in to continue").click();
    await expect(page).toHaveURL(/sign-in\?next=create/);
    expect(
      await page.evaluate(() => sessionStorage.getItem("hoppin-room-name")),
    ).toBe("Mountain air");
    expect(
      await page.evaluate(() => JSON.stringify(sessionStorage)),
    ).not.toContain("1234");
    await page.goto("/join");
    await page
      .getByLabel("Code or invitation link")
      .fill("https://example.org/room?code=1234abcd");
    await page.getByLabel("Your name").fill("Lea");
    await page.getByText("Request access").click();
    await expect(page.locator("form [role=alert]")).toBeVisible();
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBe(true);
  });
}
test("private mutation requests require same-origin JSON", async ({
  request,
}) => {
  const response = await request.post("/api/rooms", {
    headers: { origin: "https://example.org" },
    data: { action: "create" },
  });
  expect(response.status()).toBe(403);
  expect(response.headers()["cache-control"]).toContain("no-store");
});
