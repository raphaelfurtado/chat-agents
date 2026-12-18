import { expect, type Page, test } from "@playwright/test";

const ADA = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const UNAUTHORIZED = { statusCode: 401, message: "Unauthorized" };

/** Fakes the API session: 401 until the confirmation succeeds, then the confirmed person. */
async function mockAuthApi(page: Page, confirmation: { status: number; body: unknown }) {
  let signedIn = false;
  const confirmBodies: unknown[] = [];

  await page.route("**/api/v1/auth/confirm-account", async (route) => {
    confirmBodies.push(route.request().postDataJSON());
    signedIn = confirmation.status === 200;
    await route.fulfill({ status: confirmation.status, json: confirmation.body });
  });
  await page.route("**/api/v1/auth/session", async (route) => {
    await route.fulfill(
      signedIn ? { status: 200, json: ADA } : { status: 401, json: UNAUTHORIZED },
    );
  });

  return { confirmBodies };
}

test("opening the email link confirms the account and lands on the home page", async ({ page }) => {
  const { confirmBodies } = await mockAuthApi(page, { status: 200, body: ADA });

  await page.goto("/auth/confirm-account?token=emailed-token");

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeVisible();
  // Single-use tokens: the page must not confirm twice (React StrictMode runs effects twice in dev).
  expect(confirmBodies).toEqual([{ token: "emailed-token" }]);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeVisible();
});

test("an invalid or expired link shows an error with a way back to sign up", async ({ page }) => {
  await mockAuthApi(page, {
    status: 400,
    body: { statusCode: 400, message: "This confirmation link is invalid or has expired." },
  });

  await page.goto("/auth/confirm-account?token=expired-token");

  await expect(page.getByRole("alert")).toHaveText(
    "This confirmation link is invalid or has expired.",
  );
  await page.getByRole("link", { name: "Sign up again" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-up$/);
});

for (const path of ["/", "/app", "/app/settings"]) {
  test(`${path} without a session redirects to sign in`, async ({ page }) => {
    await mockAuthApi(page, { status: 400, body: {} });

    await page.goto(path);

    await expect(page).toHaveURL(/\/auth\/sign-in$/);
  });
}

test("the home fits a mobile viewport without horizontal scroll", async ({ page }) => {
  await mockAuthApi(page, { status: 200, body: ADA });
  await page.setViewportSize({ width: 375, height: 740 });

  await page.goto("/auth/confirm-account?token=emailed-token");

  await expect(page.getByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
