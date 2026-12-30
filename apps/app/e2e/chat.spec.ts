import { expect, type Page, test } from "@playwright/test";

const ADA = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const IDS = [
  "ceo",
  "cto",
  "cmo",
  "cfo",
  "coo",
  "cpo",
  "sales-director",
  "customer-success-director",
  "customer-hero-director",
];
const EXPERTS = IDS.map((id) => ({
  id,
  name: id.includes("-") ? id.replaceAll("-", " ") : id.toUpperCase(),
  description: `What the ${id} looks after.`,
  color: `expert-${id}`,
  suggestions: [1, 2, 3, 4].map((number) => `${id} question ${number}?`),
}));
const CHAT = "**/api/v1/chats/chat-1";

type Message = Record<string, unknown>;
const question = (id: string, text: string): Message => ({ id, role: "person", text });
const answer = (id: string, overrides: Message = {}): Message => ({
  id,
  role: "expert",
  expertId: "cfo",
  status: "completed",
  text: "About nine months.",
  failure: null,
  citations: [],
  media: [],
  ...overrides,
});
const chat = (...messages: Message[]) => ({ id: "chat-1", sourceIds: [], messages });
const event = (type: string, data: unknown) => `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;

/** Every call without an answer below fails, so nothing leaves the test. */
async function mockApi(page: Page, sources: Message[] = []) {
  await page.route("**/api/v1/**", (route) => route.abort());
  await page.route("**/api/v1/auth/session", (route) => route.fulfill({ json: ADA }));
  await page.route("**/api/v1/experts", (route) => route.fulfill({ json: EXPERTS }));
  await page.route("**/api/v1/sources", (route) => route.fulfill({ json: sources }));
}

const mockStream = (page: Page, body: string) =>
  page.route(`${CHAT}/stream`, (route) =>
    route.fulfill({ contentType: "text/event-stream", body }),
  );

test("a suggestion starts a chat that is still there after a reload", async ({ page }) => {
  await mockApi(page);
  let current = chat();
  let starts = 0;
  await page.route("**/api/v1/chats", (route) => {
    starts += 1;
    current = chat(
      question("q1", "cfo question 1?"),
      answer("a1", { status: "streaming", text: "" }),
    );
    return route.fulfill({ status: 201, json: current });
  });
  await page.route(CHAT, (route) => route.fulfill({ json: current }));
  await page.route(`${CHAT}/stream`, (route) => {
    current = chat(question("q1", "cfo question 1?"), answer("a1"));
    return route.fulfill({
      contentType: "text/event-stream",
      body: event("delta", { text: "About" }) + event("done", { answer: answer("a1") }),
    });
  });
  await page.goto("/app");
  await page.getByLabel("Expert").selectOption("cfo");
  await page.getByRole("button", { name: "cfo question 1?" }).dblclick();

  await expect(page).toHaveURL(/\/app\/chats\/chat-1$/);
  await expect(page.getByText("About nine months.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("About nine months.")).toHaveCount(1);
  await expect(page.getByRole("article", { name: "Answer from CFO" })).toBeVisible();
  expect(starts).toBe(1);
});

test("an answer can be stopped and the next message sent", async ({ page }) => {
  await mockApi(page);
  const running = answer("a1", { status: "streaming", text: "About" });
  const stopped = answer("a1", { status: "interrupted", text: "About" });
  let current = chat(question("q1", "Runway?"), running);
  await page.route(CHAT, (route) => route.fulfill({ json: current }));
  await mockStream(page, event("snapshot", { answer: running, pendingMedia: null }));
  await page.route(`${CHAT}/stop`, (route) => {
    current = chat(question("q1", "Runway?"), stopped);
    return route.fulfill({ json: current });
  });
  await page.route(`${CHAT}/messages`, (route) => {
    current = chat(question("q1", "Runway?"), stopped, question("q2", "Again"), answer("a2"));
    return route.fulfill({ status: 201, json: current });
  });
  await page.goto("/app/chats/chat-1");
  await page.getByRole("button", { name: "Stop answer" }).click();
  await expect(page.getByText("This answer was stopped before the end.")).toBeVisible();

  await page.getByLabel("Message", { exact: true }).fill("Again");
  await page.keyboard.press("Enter");
  await expect(page.getByText("About nine months.")).toBeVisible();
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue("");
});

test("a failed answer can be generated again without repeating the question", async ({ page }) => {
  await mockApi(page);
  let current = chat(
    question("q1", "Runway?"),
    answer("a1", { status: "failed", text: "", failure: "provider_failed" }),
  );
  await page.route(CHAT, (route) => route.fulfill({ json: current }));
  await page.route(`${CHAT}/retry`, (route) => {
    current = chat(question("q1", "Runway?"), answer("a2"));
    return route.fulfill({ json: current });
  });
  await page.goto("/app/chats/chat-1");
  await expect(page.getByRole("alert")).toContainText("The answer didn't arrive");
  await page.getByRole("button", { name: "Try again" }).click();

  await expect(page.getByText("About nine months.")).toBeVisible();
  await expect(page.getByText("Runway?")).toHaveCount(1);
});

test("deleting a source marks its citation in an old chat", async ({ page }) => {
  let sources: Message[] = [
    {
      id: "s1",
      kind: "pdf",
      name: "report.pdf",
      status: "ready",
      failure: null,
      createdAt: "2026-12-01T12:00:00.000Z",
    },
  ];
  await mockApi(page);
  await page.route("**/api/v1/sources", (route) => route.fulfill({ json: sources }));
  await page.route("**/api/v1/sources/s1", (route) => {
    sources = [];
    return route.fulfill({ status: 204 });
  });
  await page.route(CHAT, (route) =>
    route.fulfill({
      json: chat(
        question("q1", "Runway?"),
        answer("a1", {
          citations: [
            {
              number: 1,
              sourceId: "s1",
              sourceName: "report.pdf",
              page: 2,
              startSeconds: null,
              removed: sources.length === 0,
            },
          ],
        }),
      ),
    }),
  );
  await page.goto("/app/chats/chat-1");
  const citations = page.getByRole("region", { name: "Sources of this answer" });
  await expect(citations).toHaveText(/report\.pdf, page 2$/);

  await page.getByRole("button", { name: "Add sources" }).click();
  await page.getByRole("button", { name: "Delete report.pdf" }).click();
  await page.getByRole("button", { name: "Delete source" }).click();
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.reload();
  await expect(citations).toContainText("(source removed)");
});

for (const width of [375, 768, 1440]) {
  test(`the bar stays in view and nothing is covered at ${width}px`, async ({ page }) => {
    await mockApi(page);
    const messages = Array.from({ length: 12 }, (_, index) => [
      question(`q${index}`, `Question ${index} ${"long ".repeat(30)}`),
      answer(`a${index}`, { text: `Answer ${index}. ${"Some advice. ".repeat(40)}` }),
    ]).flat();
    await page.route(CHAT, (route) => route.fulfill({ json: chat(...messages) }));
    await page.setViewportSize({ width, height: 812 });
    await page.goto("/app/chats/chat-1");

    const message = page.getByLabel("Message", { exact: true });
    const add = page.getByRole("button", { name: "Add sources" });
    const lastAnswer = page.getByRole("article").last();
    await expect(lastAnswer).toBeInViewport();
    const boxOf = async (locator: typeof add) => (await locator.boundingBox())!;
    const button = await boxOf(add);
    const end = await boxOf(lastAnswer);
    expect(end.y + end.height, "the end of the chat is above the button").toBeLessThanOrEqual(
      button.y,
    );
    for (const control of [message, page.getByRole("button", { name: "Send message" })]) {
      expect((await boxOf(control)).y).toBeGreaterThanOrEqual(button.y + button.height);
    }

    await page.evaluate(() => window.scrollTo(0, 0));
    for (const control of [message, add, page.getByLabel("Expert")]) {
      await expect(control).toBeInViewport({ ratio: 1 });
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test(`the home shows the experts without scrolling sideways at ${width}px`, async ({ page }) => {
    await mockApi(page);
    await page.setViewportSize({ width, height: 812 });
    await page.goto("/app");
    await expect(page.getByRole("button", { name: "ceo question 4?" })).toBeVisible();
    await expect(page.getByLabel("Message", { exact: true })).toBeInViewport({ ratio: 1 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test("the chat works with the keyboard alone", async ({ page }) => {
  await mockApi(page);
  const sent: unknown[] = [];
  await page.route("**/api/v1/chats", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: chat(question("q1", "Hi"), answer("a1")) });
  });
  await page.route(CHAT, (route) =>
    route.fulfill({ json: chat(question("q1", "Hi"), answer("a1")) }),
  );
  await page.goto("/app");
  await expect(page.getByRole("button", { name: "ceo question 1?" })).toBeVisible();
  const tabTo = async (name: string) => {
    for (let presses = 0; presses < 20; presses += 1) {
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      const label = await focused.evaluate(
        (element) =>
          element.getAttribute("aria-label") ??
          (element as HTMLInputElement).labels?.[0]?.textContent ??
          element.textContent,
      );
      if (label?.trim() === name) return;
    }
    throw new Error(`"${name}" cannot be reached with Tab`);
  };

  await tabTo("ceo question 1?");
  await tabTo("Add sources");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Sources" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("button", { name: "Add sources" })).toBeFocused();

  await tabTo("Expert");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("What the cto looks after.")).toBeVisible();
  await tabTo("Message");
  await page.keyboard.type("Hi");
  await page.keyboard.press("Enter");

  await expect(page.getByText("About nine months.")).toBeVisible();
  expect(sent).toEqual([{ expertId: "cto", text: "Hi", sourceIds: [] }]);
});

test("the bar never covers the suggestion that has the focus", async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/app");
  const suggestions = page.getByRole("button", { name: /^ceo question/ });
  await suggestions.first().focus();
  const composer = page.locator("[data-composer]");

  for (let index = 1; index < 4; index += 1) {
    await page.keyboard.press("Tab");
    const suggestion = suggestions.nth(index);
    await expect(suggestion).toBeFocused();
    const box = (await suggestion.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual((await composer.boundingBox())!.y);
  }
});

test("each expert has its own color with enough contrast", async ({ page }) => {
  await mockApi(page);
  await page.goto("/app");
  await expect(page.getByLabel("Expert")).toBeVisible();
  const { ink, colors } = await page.evaluate((ids) => {
    const style = getComputedStyle(document.documentElement);
    const canvas = document.createElement("canvas").getContext("2d")!;
    const luminance = (token: string) => {
      canvas.fillStyle = style.getPropertyValue(token);
      canvas.fillRect(0, 0, 1, 1);
      const [red = 0, green = 0, blue = 0] = [...canvas.getImageData(0, 0, 1, 1).data].map(
        (value) =>
          value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4,
      );
      return { hex: canvas.fillStyle, value: 0.2126 * red + 0.7152 * green + 0.0722 * blue };
    };
    return { ink: luminance("--foreground"), colors: ids.map((id) => luminance(`--expert-${id}`)) };
  }, IDS);

  expect(new Set(colors.map(({ hex }) => hex)).size).toBe(IDS.length);
  for (const { hex, value } of colors) {
    expect((value + 0.05) / (ink.value + 0.05), String(hex)).toBeGreaterThanOrEqual(4.5);
  }
});
