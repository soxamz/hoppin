import { expect, type Page, test } from "@playwright/test";

const user = {
  id: "test-user",
  name: "Mira",
  email: "mira@example.com",
  emailVerified: true,
};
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
  await page.getByText("Continue creating your room").click();
  await expect(page.getByLabel("Room name")).toHaveValue("Beach weekend");
  await expect(page.locator("#sheet select")).toHaveValue("3");
  expect(registrations).toBe(1);
  await page.goto("/account");
  await page.getByText("Sign out").click();
  await expect(page.locator(".labHead .pill")).toHaveText(/Sign in/);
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
});
