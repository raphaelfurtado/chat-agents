import { expect, type Page, test } from "@playwright/test";

const GENERIC_RESPONSE = {
  message: "If this email can be used, you will receive a confirmation link shortly.",
};

async function fillSignUp(page: Page, confirmPassword = "analytical-engine") {
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByLabel("Password", { exact: true }).fill("analytical-engine");
  await page.getByLabel("Confirm password").fill(confirmPassword);
}

// Signed out: the auth layout checks the session and must not send the visitor to /app.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill({ status: 401, json: { statusCode: 401, message: "Unauthorized" } }),
  );
});

test("signing up shows the generic confirmation message", async ({ page }) => {
  let requestBody: unknown;
  await page.route("**/api/v1/auth/sign-up", async (route) => {
    requestBody = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: GENERIC_RESPONSE });
  });

  await page.goto("/auth/sign-up");
  await fillSignUp(page);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(
    "If ada@example.com can be used for a new account, we sent a confirmation link to it.",
  );
  expect(requestBody).toEqual({
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    password: "analytical-engine",
    passwordConfirmation: "analytical-engine",
  });
});

test("mismatched passwords are reported without calling the API", async ({ page }) => {
  let called = false;
  await page.route("**/api/v1/auth/sign-up", async (route) => {
    called = true;
    await route.fulfill({ status: 202, json: GENERIC_RESPONSE });
  });

  await page.goto("/auth/sign-up");
  await fillSignUp(page, "something-else");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByText("Passwords do not match")).toBeVisible();
  await expect(page.getByLabel("Confirm password")).toBeFocused();
  expect(called).toBe(false);
});

test("the form fits a mobile viewport without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/auth/sign-up");

  await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
