import { expect, test } from "@playwright/test";

const RESET_LINK = "/auth/reset-password?token=token-from-the-email";
const PASSWORD = "difference-engine";

// Signed out: the auth layout checks the session on sign-in and forgot-password.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill({ status: 401, json: { statusCode: 401, message: "Unauthorized" } }),
  );
});

test("forgot password → emailed link → new password → sign in with a confirmation", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/forgot-password", (route) =>
    route.fulfill({
      status: 202,
      json: {
        message:
          "If an account exists for this email, you will receive a password reset link shortly.",
      },
    }),
  );
  let resetBody: unknown;
  await page.route("**/api/v1/auth/reset-password", async (route) => {
    resetBody = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      json: { message: "Your password has been changed. Sign in with your new password." },
    });
  });

  await page.goto("/auth/forgot-password");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();

  // The person opens the link from the email.
  await page.goto(RESET_LINK);
  await expect(
    page.getByRole("heading", { level: 1, name: "Choose a new password" }),
  ).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm new password").fill(PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();

  await expect(page).toHaveURL(/\/auth\/sign-in$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign in to chat-agents" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(
    "Your password has been changed. Sign in with your new password.",
  );
  expect(resetBody).toEqual({
    token: "token-from-the-email",
    password: PASSWORD,
    passwordConfirmation: PASSWORD,
  });
});

test("different passwords block the submit", async ({ page }) => {
  let called = false;
  await page.route("**/api/v1/auth/reset-password", async (route) => {
    called = true;
    await route.fulfill({ status: 200, json: {} });
  });

  await page.goto(RESET_LINK);
  await page.getByLabel("New password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm new password").fill("another-password");
  await page.getByRole("button", { name: "Change password" }).click();

  await expect(page.getByText("Passwords do not match")).toBeVisible();
  await expect(page.getByLabel("Confirm new password")).toBeFocused();
  await expect(page).toHaveURL(RESET_LINK);
  expect(called).toBe(false);
});

test("an invalid token shows an error with a link to request a new one", async ({ page }) => {
  await page.route("**/api/v1/auth/reset-password", (route) =>
    route.fulfill({
      status: 400,
      json: { statusCode: 400, message: "This password reset link is invalid or has expired." },
    }),
  );

  await page.goto(RESET_LINK);
  await page.getByLabel("New password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm new password").fill(PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();

  await expect(page.getByRole("alert")).toHaveText(
    "This password reset link is invalid or has expired.",
  );
  await page.getByRole("link", { name: "Request a new link" }).click();
  await expect(page).toHaveURL(/\/auth\/forgot-password$/);
});

test("a link without a token explains how to get a new one", async ({ page }) => {
  await page.goto("/auth/reset-password");

  await expect(page.getByRole("alert")).toHaveText(
    "This password reset link is invalid or has expired.",
  );
  await expect(page.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
    "href",
    "/auth/forgot-password",
  );
});

test("the form fits a mobile viewport without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(RESET_LINK);

  await expect(page.getByRole("button", { name: "Change password" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
