import { expect, test } from "@playwright/test";

test("the print stack supports swipes and keyboard navigation", async ({
  page,
}) => {
  await page.goto("/sign-in");
  const pile = page.getByRole("button", { name: "Next print" });
  await pile.press("ArrowRight");
  await expect(page.locator(".depth0 em")).toHaveText("Surf club");
  const bounds = await pile.boundingBox();
  if (!bounds) throw new Error("Missing prints");
  await page.mouse.move(bounds.x + 50, bounds.y + 100);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 135, bounds.y + 100, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".depth0 em")).toHaveText("Italian summer");
  await page.getByText("Explore the sample workspace").click();
  await expect(page.locator(".folder")).toHaveCount(3);
});
for (const width of [375, 820, 1440]) {
  test(`owners organize and revisit sample rooms at ${width}px`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 825 });
    if (width === 375) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/dashboard");
    await expect(page.locator(".folder")).toHaveCount(3);
    await page.getByRole("button", { name: "Switch theme" }).click();
    await page
      .getByRole("button", { name: "Pin Surf club", exact: true })
      .click();
    await expect(page.locator(".folder").first()).toContainText("Surf club");
    await page.reload();
    await expect(page.locator(".studio")).not.toHaveClass(/dark/);
    await page.getByLabel("Find a room").fill("surf");
    await expect(page.locator(".roomTile")).toHaveCount(1);
    await page.getByRole("button", { name: "List view" }).click();
    await page.locator(".roomList a").first().click();
    await page.getByRole("button", { name: "PDFs" }).click();
    await page.locator(".likeFile").first().click();
    await page.locator(".fileOpen").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Favorites" }).click();
    await expect(page.locator(".fileOpen")).toHaveCount(1);
    await page.getByRole("link", { name: "Activity", exact: true }).click();
    await expect(page.locator(".changeFeed a").first()).toContainText(
      "You saved",
    );
    await page.getByRole("link", { name: "Create room" }).click();
    await page.getByLabel("Room name").fill("Northern lights");
    await page.getByText("Create demo room").click();
    await expect(page.locator("h1")).toHaveText("Northern lights");
    await page.getByText("Browse rooms").click();
    await page.getByRole("link", { name: "Join", exact: true }).click();
    await page.locator("dialog input").fill("sea729");
    await page.getByText("Open room", { exact: true }).click();
    await expect(page.locator("h1")).toHaveText("Italian summer");
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
}
