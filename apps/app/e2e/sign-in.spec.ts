import { expect, type Page, test } from "@playwright/test";

const ADA = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const UNAUTHORIZED = { statusCode: 401, message: "Unauthorized" };
const INVALID_CREDENTIALS = { statusCode: 401, message: "Invalid email or password" };

/** Fakes the auth API: a session exists after a successful sign-in and until sign-out. */
async function mockAuthApi(
  page: Page,
  options: { signedIn?: boolean; signIn?: { status: number; body: unknown } } = {},
) {
  let signedIn = options.signedIn ?? false;
  const signInBodies: unknown[] = [];
  let signOutCalls = 0;
  const signIn = options.signIn ?? { status: 200, body: ADA };

  await page.route("**/api/v1/auth/sign-in", async (route) => {
    signInBodies.push(route.request().postDataJSON());
    signedIn = signIn.status === 200;
    await route.fulfill({ status: signIn.status, json: signIn.body });
  });
  await page.route("**/api/v1/auth/sign-out", async (route) => {
    signOutCalls += 1;
    signedIn = false;
    await route.fulfill({ status: 204 });
  });
  await page.route("**/api/v1/auth/session", async (route) => {
    await route.fulfill(
      signedIn ? { status: 200, json: ADA } : { status: 401, json: UNAUTHORIZED },
    );
  });

  return { signInBodies, signOutCalls: () => signOutCalls };
}

test("signing in lands on the home page and signing out returns to sign in", async ({ page }) => {
  const api = await mockAuthApi(page);

  await page.goto("/auth/sign-in");
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign in to chat-agents" }),
  ).toBeVisible();
  await page.getByLabel("Email").fill("Ada@Example.com");
  await page.getByLabel("Password", { exact: true }).fill("analytical-engine");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeVisible();
  expect(api.signInBodies).toEqual([{ email: "ada@example.com", password: "analytical-engine" }]);

  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/auth\/sign-in$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign in to chat-agents" }),
  ).toBeVisible();
  expect(api.signOutCalls()).toBe(1);

  await page.goto("/app");
  await expect(page).toHaveURL(/\/auth\/sign-in$/);
});

test("invalid credentials are announced and the person stays on the page", async ({ page }) => {
  await mockAuthApi(page, { signIn: { status: 401, body: INVALID_CREDENTIALS } });

  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("alert")).toHaveText("Invalid email or password");
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  await expect(page).toHaveURL(/\/auth\/sign-in$/);
});

test("the sign-in page links to password recovery and sign up", async ({ page }) => {
  await mockAuthApi(page);

  await page.goto("/auth/sign-in");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/auth\/forgot-password$/);

  await page.goto("/auth/sign-in");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-up$/);
});

for (const path of ["/auth/sign-in", "/auth/sign-up"]) {
  test(`a signed-in person opening ${path} is sent to the home page`, async ({ page }) => {
    await mockAuthApi(page, { signedIn: true });

    await page.goto(path);

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1, name: "Welcome, Ada" })).toBeVisible();
  });
}

test("the sign-in form fits a mobile viewport without horizontal scroll", async ({ page }) => {
  await mockAuthApi(page);
  await page.setViewportSize({ width: 375, height: 740 });

  await page.goto("/auth/sign-in");

  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("the private header with sign out fits a mobile viewport", async ({ page }) => {
  await mockAuthApi(page, { signedIn: true });
  await page.setViewportSize({ width: 375, height: 740 });

  await page.goto("/app");

  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
