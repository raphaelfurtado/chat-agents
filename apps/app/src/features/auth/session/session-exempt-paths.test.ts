import { describe, expect, it } from "vitest";
import { isSessionRedirectExempt } from "./session";

describe("isSessionRedirectExempt", () => {
  it.each([
    ["/auth/confirm-account", true],
    ["/auth/confirm-account/", true],
    ["/auth/reset-password", true],
    ["/auth/sign-in", false],
    ["/auth/sign-up", false],
    ["/auth/forgot-password", false],
  ])("%s → %s", (path, exempt) => {
    expect(isSessionRedirectExempt(path)).toBe(exempt);
  });
});
