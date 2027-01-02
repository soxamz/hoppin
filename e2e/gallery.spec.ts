import { expect, test } from "@playwright/test";
import type { Asset } from "../apps/web/src/features/rooms/files";

for (const width of [320, 820, 1440]) {
  test(`private gallery at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const code = "aabb1122";
    const cover = {
      owner: true,
      name: "A".repeat(60),
      code,
      cover: 1,
      count: 1,
      requests: 0,
      pinned: false,
      role: "admin",
      expires: new Date(Date.now() + 600000).toISOString(),
    };
    const files: Asset[] = Array.from({ length: 14 }, (_, i) => ({
      id: String(i),
      name: `Journal ${i + 1}.txt`,
      size: 1200,
      mime: "text/plain",
      by: "Host",
      created: new Date().toISOString(),
      mine: true,
      status: "succeeded",
      reviewed: false,
      match: i === 0 ? "1" : null,
      reason: i === 0 ? "Similar content" : null,
      thumbnail: false,
    }));
    await page.route("**/api/account", (r) =>
      r.fulfill({ status: 401, json: {} }),
    );
    await page.route("**/api/rooms?*", (r) =>
      r.fulfill({
        json: { state: "active", room: cover, members: [], events: [] },
      }),
    );
    await page.route("**/api/rooms/media?*", (r) =>
      new URL(r.request().url()).searchParams.has("id")
        ? r.fulfill({ body: "Synthetic document" })
        : r.fulfill({ json: { files, used: 16800 } }),
    );
    await page.goto(`/room?code=${code}`);
    await expect(
      page.getByRole("button", { name: "Open Journal 1.txt" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width === 320) {
      await page
        .getByRole("button", { name: "Share invitation", exact: true })
        .click();
      await expect(page.getByText("Copy invite link")).toBeVisible();
      await page.getByText("Hide invitation").click();
    }
    await page.getByText("Show more files").click();
    await expect(
      page.getByRole("button", { name: "Open Journal 14.txt" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Review 1 possible match/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Synthetic document")).toHaveCount(2);
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await page.keyboard.press("ArrowRight");
    await expect(dialog.getByText("2 / 14")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("searchbox").fill("Journal 13");
    await expect(
      page.getByRole("button", { name: /Open Journal/ }),
    ).toHaveCount(1);
    await page.getByRole("button", { name: /People 1/ }).click();
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    await page.getByRole("button", { name: "Files", exact: true }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("Journal 13");
  });
}
