import { expect, test } from "@playwright/test";
import collection from "../apps/web/src/features/landing/collection.json";
import rooms from "../apps/web/src/features/landing/rooms.json";

test("sample photos belong to one room and covers match their room", () => {
  const photos = rooms.flatMap((room) => room.photos);
  expect(new Set(photos).size).toBe(photos.length);
  for (const [code, , cover] of collection.walks) {
    expect(rooms.find((room) => room.code === code)?.photos).toContain(cover);
  }
});

test("shared items have unique covers", () => {
  const samples = [
    ...collection.carousel,
    ...collection.notes.map(([id]) => id),
    ...collection.sharedShots,
  ];
  const covers = samples.map((id) => {
    const f = collection.keepsakes[id as keyof typeof collection.keepsakes];
    return f && "poster" in f ? f.poster : id;
  });
  expect(new Set(covers).size).toBe(40);
});
for (const width of [390, 1366]) {
  test(`landing at ${width}px has equal media groups and working filters`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 740 ? 844 : 740 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const requests: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith(".mp4")) requests.push(r.url());
    });
    await page.goto("/");
    await expect(page.locator(".whirl")).toHaveClass(/loaded/);
    const groups = async (s: string, n: number) => {
      for (const cls of [
        ":not(.tripCard)",
        ".movie",
        ".book",
        ":is(.extra,.checklist,.event)",
      ]) {
        await expect(page.locator(s + cls)).toHaveCount(n);
      }
    };
    await groups(".leaf:not([hidden])", width < 740 ? 4 : 6);
    await groups(".print", 1);
    await groups(".squarePic[aria-hidden=false]", 3);
    for (const name of ["Mira", "Eli", "Ana"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await groups(".squarePic[aria-hidden=false]", 1);
    }
    await page.getByRole("button", { name: "Everyone", exact: true }).click();
    expect(requests).toHaveLength(0);
    await page.locator(".squarePic.media-citrus").click();
    await page.locator(".turnPage").click();
    await expect(page.locator(".tripView")).toHaveAttribute("data-page", "1");
    await page.keyboard.press("Escape");
    await page.locator(".squarePic.checklist").click();
    await page.getByRole("checkbox").first().check();
    await expect(page.locator(".packing output")).toHaveText("1 of 6 packed");
    await page.getByRole("button", { name: "Close viewer" }).click();
    await page.locator(".squarePic.movie").first().click();
    await expect(page.locator("video")).toHaveAttribute("src", /surf.mp4/);
    await page.keyboard.press("Escape");
    await page.locator("[data-act=theme]").click();
    await expect(page.locator(".hoppin")).not.toHaveClass(/dark/);
    await page.locator(".ask").first().click();
    await expect(page.locator("#answer-0")).not.toHaveAttribute("inert", "");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const globe = page.locator(".world.ready canvas");
    if (width < 740) await page.locator('[data-act="tourMenu"]').click();
    await page
      .getByRole("button", { name: "Explore rooms", exact: true })
      .click();
    await expect(page.locator("#explore")).toBeInViewport({ ratio: 0.5 });
    await globe.click();
    await expect(page.locator(".locationCard")).not.toHaveAttribute(
      "data-act",
      "walk:sea729",
    );
    await page.locator(".locationCard").click();
    await expect(page.locator("#viewer")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator("#timeRange").press("Home");
    await page.locator('[data-act="makeTimed"]').click();
    await expect(page.locator("#sheet select")).toHaveValue("0");
    await page.getByLabel("Room name").fill("Our trip");
    await page.getByRole("button", { name: "Create demo room" }).click();
    await expect(page.locator(".draft")).toContainText("Our trip");
    expect(errors).toEqual([]);
  });
}
test("landing controls recover from failed transitions and globe textures", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    Object.defineProperty(document, "startViewTransition", {
      value(change: () => void) {
        change();
        return { finished: Promise.reject(new Error("Transition skipped")) };
      },
    });
  });
  await page.route(/\/landing\/pics\/(globe|satlas)\.webp$/, (route) =>
    route.abort(),
  );
  await page.goto("/");
  await expect(page.locator(".whirl")).toHaveClass(/loaded/);
  const theme = page.locator("[data-act=theme]");
  await theme.click();
  await expect(page.locator(".hoppin")).not.toHaveClass(/dark/);
  await theme.click();
  await expect(page.locator(".hoppin")).toHaveClass(/dark/);
  await expect(page.locator("html")).not.toHaveClass(/themeReveal/);

  await page.locator("#explore").scrollIntoViewIfNeeded();
  await expect(page.locator(".world")).toHaveClass(/staticPhoto/);
  await expect(page.locator(".world canvas")).toBeHidden();
  await page.locator(".locationCard").click();
  await expect(page.locator("#viewer")).toBeVisible();
  expect(errors).toEqual([]);
});
test("only known sample codes open a demo album", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".whirl")).toHaveClass(/loaded/);
  await page.getByRole("button", { name: "Join with code" }).first().click();
  const code = page.getByLabel("Code or invitation link");
  await code.fill("not-a-room");
  await code.press("Enter");
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "sample code",
  );
  await code.fill("sea729");
  await code.press("Enter");
  await expect(page.locator("#viewer")).toBeVisible();
  await expect(page.locator(".heroPic")).toHaveAttribute("src", /x91.webp/);
});
