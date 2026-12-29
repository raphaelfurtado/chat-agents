import { expect, type Page, test } from "@playwright/test";

const LONG_PERSON = {
  id: "user-1",
  firstName: "Wolfeschlegelsteinhausenbergerdorff",
  lastName: "Lovelace",
  email: "a.very.long.address.that.keeps.going.and.going@subdomain.example-company.com",
};

/** Session: a person, or null for signed out. Every other call fails, so nothing leaves the test. */
async function mockSession(page: Page, person: typeof LONG_PERSON | null) {
  await page.route("**/api/v1/auth/**", (route) => route.abort());
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill(
      person
        ? { status: 200, json: person }
        : { status: 401, json: { statusCode: 401, message: "Unauthorized" } },
    ),
  );
}

const PAGES = [
  { path: "/auth/sign-in", signedIn: false },
  { path: "/auth/sign-up", signedIn: false },
  { path: "/auth/confirm-account", signedIn: false },
  { path: "/auth/forgot-password", signedIn: false },
  { path: "/auth/reset-password?token=example", signedIn: false },
  { path: "/auth/reset-password", signedIn: false },
  { path: "/missing-page", signedIn: false },
  { path: "/app", signedIn: true },
  { path: "/app/missing-page", signedIn: true },
];

for (const { path, signedIn } of PAGES) {
  test(`${path} never scrolls sideways and shows the brand`, async ({ page }) => {
    await mockSession(page, signedIn ? LONG_PERSON : null);

    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("banner").locator("svg").first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `at ${width}px`).toBe(0);
    }
  });
}

for (const { path, signedIn } of [
  { path: "/auth/sign-in", signedIn: false },
  { path: "/app", signedIn: true },
]) {
  test(`the first Tab on ${path} offers to skip to the content`, async ({ page }) => {
    await mockSession(page, signedIn ? LONG_PERSON : null);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("main")).toBeFocused();
  });
}

test("the sign-in form works with the keyboard alone, including the password toggle", async ({
  page,
}) => {
  await mockSession(page, null);
  let body: unknown;
  await page.route("**/api/v1/auth/sign-in", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ status: 401, json: { message: "Invalid email or password" } });
  });
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").focus();
  await page.keyboard.type("ada@example.com");
  await page.keyboard.press("Tab");
  await page.keyboard.type("analytical-engine");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Show password" })).toBeFocused();
  await page.keyboard.press("Space");

  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("analytical-engine");
  await expect(page.getByRole("button", { name: "Hide password" })).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Invalid email or password");
  expect(body).toEqual({ email: "ada@example.com", password: "analytical-engine" });
});

for (const { reducedMotion, running } of [
  { reducedMotion: "reduce", running: 0 },
  { reducedMotion: "no-preference", running: 1 },
] as const) {
  test(`taking a seat with prefers-reduced-motion: ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await mockSession(page, LONG_PERSON);
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Finished animations with a fill mode are still listed, so this does not depend on timing.
    const animations = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((animation) => (animation as CSSAnimation).animationName === "take-seat").length,
    );
    expect(animations).toBe(running);
  });
}

/** Types each value and moves on with Tab; null only moves on. Fails if a stop has no focus ring. */
async function fillWithKeyboard(page: Page, values: (string | null)[]) {
  for (const value of values) {
    if (value !== null) {
      await page.keyboard.type(value);
    }
    await page.keyboard.press("Tab");
    // Polled because the ring fades in with a transition.
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.activeElement!).boxShadow))
      .toMatch(/[1-9]\d*px/);
  }
}

const PASSWORD = "analytical-engine";
const KEYBOARD_FORMS = [
  {
    path: "/auth/sign-up",
    endpoint: "sign-up",
    firstField: "First name",
    // The null after each password is its show/hide button.
    values: ["Ada", "Lovelace", "ada@example.com", PASSWORD, null, PASSWORD, null],
    result: "Check your email",
  },
  {
    path: "/auth/forgot-password",
    endpoint: "forgot-password",
    firstField: "Email",
    values: ["ada@example.com"],
    result: "Check your email",
  },
  {
    path: "/auth/reset-password?token=example",
    endpoint: "reset-password",
    firstField: "New password",
    values: [PASSWORD, null, PASSWORD, null],
    result: "Sign in to chat-agents",
  },
];

for (const { path, endpoint, firstField, values, result } of KEYBOARD_FORMS) {
  test(`${path} can be completed with the keyboard alone`, async ({ page }) => {
    await mockSession(page, null);
    await page.route(`**/api/v1/auth/${endpoint}`, (route) =>
      route.fulfill({ status: 200, json: { message: "ok" } }),
    );
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(page.getByLabel(firstField, { exact: true })).toBeFocused();
    await fillWithKeyboard(page, values);
    await page.keyboard.press("Enter");

    await expect(page.getByRole("heading", { level: 1, name: result })).toBeVisible();
  });
}

test("signing out works with the keyboard alone", async ({ page }) => {
  await mockSession(page, LONG_PERSON);
  await page.route("**/api/v1/auth/sign-out", async (route) => {
    await mockSession(page, null);
    await route.fulfill({ status: 204 });
  });
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/auth\/sign-in$/);
});
