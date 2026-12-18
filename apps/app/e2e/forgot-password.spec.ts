import { expect, test } from "@playwright/test";

const NEUTRAL_RESPONSE = {
  message: "If an account exists for this email, you will receive a password reset link shortly.",
};

// Signed out: the auth layout checks the session and must not send the visitor to /app.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill({ status: 401, json: { statusCode: 401, message: "Unauthorized" } }),
  );
});

test("requesting a reset link shows the neutral message", async ({ page }) => {
  let requestBody: unknown;
  await page.route("**/api/v1/auth/forgot-password", async (route) => {
    requestBody = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: NEUTRAL_RESPONSE });
  });

  await page.goto("/auth/forgot-password");
  await expect(
    page.getByRole("heading", { level: 1, name: "Forgot your password?" }),
  ).toBeVisible();
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();

  const heading = page.getByRole("heading", { level: 1, name: "Check your email" });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
  await expect(page.getByRole("status")).toHaveText(
    "If an account exists for this email, you will receive a reset link.",
  );
  await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
    "href",
    "/auth/sign-in",
  );
  expect(requestBody).toEqual({ email: "ada@example.com" });
});

test("an invalid email is reported without calling the API", async ({ page }) => {
  let called = false;
  await page.route("**/api/v1/auth/forgot-password", async (route) => {
    called = true;
    await route.fulfill({ status: 202, json: NEUTRAL_RESPONSE });
  });

  await page.goto("/auth/forgot-password");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Send reset link" }).click();

  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeFocused();
  expect(called).toBe(false);
});

test("the form fits a mobile viewport without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/auth/forgot-password");

  await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
