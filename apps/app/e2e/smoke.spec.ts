import { expect, test } from "@playwright/test";

test("a página inicial exibe apenas o título Hello World", async ({ page }) => {
  await page.goto("/");

  const heading = page.getByRole("heading", { level: 1, name: "Hello World" });
  await expect(heading).toBeVisible();
  await expect(page.getByRole("heading")).toHaveCount(1);
  await expect(page.getByRole("main")).toHaveText("Hello World");
});
