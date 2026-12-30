import { expect, type Page, test } from "@playwright/test";

const user = {
  id: "test-user",
  name: "Mira",
  email: "mira@example.com",
  emailVerified: true,
};
test.beforeEach(async ({ context }) => {
  await context.route("**/api/rooms", (route) =>
    route.fulfill({ json: { rooms: [], events: [] } }),
  );
});
async function credentials(page: Page) {
  await page.locator("input[name=email]").fill(user.email);
  await page.locator("input[name=password]").fill("example-only");
  await page.locator("form button[type=submit]").click();
}
test("owner registration retries profile sync and restores a permanent room draft", async ({
  page,
}) => {
  let active = false;
  let registrations = 0;
  let attempts = 0;
  await page.route("**/api/account", (route) => {
    if (!active)
      return route.fulfill({ status: 401, json: { error: "Unauthorized" } });
    if (route.request().method() === "POST" && ++attempts === 1)
      return route.fulfill({ status: 503, json: {} });
    return route.fulfill({ json: { user } });
  });
  await page.route("**/api/auth/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/sign-up/email")) {
      active = true;
      registrations++;
    }
    if (path.endsWith("/sign-out")) active = false;
    return route.fulfill({
      json: active ? { user, token: "example" } : { success: true },
    });
  });
  await page.goto("/#create");
  await page.getByLabel("Room name").fill("Beach weekend");
  await page.locator("#sheet select").selectOption("3");
  await page.getByText("Sign in to continue").click();
  await page.getByText("Create an account").click();
  await page.getByLabel("Your name").fill(user.name);
  await credentials(page);
  await page.getByText("Retry profile sync").click();
  await page.getByText("View room draft").click();
  await expect(page.getByText("Beach weekend")).toBeVisible();
  await expect(page.getByText(/Permanent room draft/)).toBeVisible();
  expect(registrations).toBe(1);
  await page.goto("/account");
  await page.getByText("Sign out").click();
  await expect(page).toHaveURL(/sign-in$/);
  await expect(page.getByLabel("Email address")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/sign-in$/);
  await expect(page.getByText("Beach weekend")).toHaveCount(0);
});
test("sign-in errors, recovery and returning owner", async ({ page }) => {
  let active = false;
  let attempts = 0;
  await page.route("**/api/account", (route) =>
    route.fulfill(active ? { json: { user } } : { status: 401, json: {} }),
  );
  await page.route("**/api/auth/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/sign-in/email")) {
      if (++attempts === 1)
        return route.fulfill({
          status: 401,
          json: {
            message: "Incorrect credentials",
            code: "INVALID_EMAIL_OR_PASSWORD",
          },
        });
      active = true;
    }
    return route.fulfill({
      json: active ? { user, token: "example" } : { status: true },
    });
  });
  await page.goto("/sign-in");
  await credentials(page);
  await expect(page.locator("form [role=alert]")).toBeVisible();
  await page.getByText("Forgot password?").click();
  await page.getByLabel("Email address").fill(user.email);
  await page.getByText("Send reset link").click();
  await expect(page.getByText(/If an account exists/)).toBeVisible();
  await page.goto("/reset-password");
  await expect(page.getByText(/invalid or expired/)).toBeVisible();
  await page.goto("/reset-password?token=example");
  await page.getByLabel("New password", { exact: true }).fill("a-new-example");
  await page.getByText("Save password").click();
  await expect(page.getByText(/Password updated/)).toBeVisible();
  await credentials(page);
  await expect(page).toHaveURL(/dashboard$/);
  await expect(
    page.getByRole("link", { name: "Manage account" }),
  ).toBeVisible();
  await expect(page.getByText("No rooms yet")).toBeVisible();
  await expect(page.getByText(/sample|demo/i)).toHaveCount(0);
  await page.goto("/sign-in");
  await expect(page).toHaveURL(/dashboard$/);
  await page.goto("/");
  await page.locator(".labHead .pill").filter({ hasText: "My rooms" }).click();
  await expect(page).toHaveURL(/dashboard$/);
  active = false;
  await page.reload();
  await expect(page).toHaveURL(/sign-in$/);
});

test("private routes never fall back to sample rooms", async ({ page }) => {
  let status = 503;
  await page.route("**/api/account", (route) =>
    route.fulfill({ status, json: {} }),
  );
  await page.goto("/dashboard#create");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "session",
  );
  await expect(page.locator(".roomTile, .folder, dialog")).toHaveCount(0);
  status = 401;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page).toHaveURL(/sign-in$/);
  for (const route of ["/welcome", "/account", "/dashboard#join"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/sign-in$/);
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(
      page.locator('a[href*="preview"], a[href*="#join"]'),
    ).toHaveCount(0);
  }
});

test("a failed sign-out stays on the account and a successful one signs out other tabs", async ({
  page,
  context,
}) => {
  let active = true;
  await context.route("**/api/account", (route) =>
    route.fulfill(active ? { json: { user } } : { status: 401, json: {} }),
  );
  await context.route("**/api/auth/**", (route) =>
    route.fulfill({ json: { success: true } }),
  );
  await page.goto("/dashboard");
  await expect(page.getByText("No rooms yet")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/account");
  await other.getByText("Sign out").click();
  await expect(other.getByRole("main").getByRole("alert")).toContainText(
    "Couldn’t sign out",
  );
  active = false;
  await other.getByText("Sign out", { exact: true }).click();
  await expect(other).toHaveURL(/sign-in$/);
  await expect(page).toHaveURL(/sign-in$/);
});
