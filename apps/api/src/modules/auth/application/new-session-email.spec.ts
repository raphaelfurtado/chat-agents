import { describe, expect, it } from "vitest";
import { buildNewSessionEmail, describeDevice, formatSignInTime } from "./new-session-email";

describe("new session email", () => {
  it("formats the sign-in time in UTC", () => {
    expect(formatSignInTime(new Date("2026-12-18T14:48:31.000Z"))).toBe("2026-12-18 14:48 UTC");
  });

  it.each([
    [undefined, "Unknown device"],
    ["   ", "Unknown device"],
    [" Firefox ", "Firefox"],
    ["x".repeat(300), `${"x".repeat(256)}…`],
  ])("describes the user agent %j", (userAgent, expected) => {
    expect(describeDevice(userAgent)).toBe(expected);
  });

  it("escapes the name and the user agent in the HTML body", () => {
    const message = buildNewSessionEmail({
      to: "ada@example.com",
      firstName: "<Ada>",
      signedInAt: new Date("2026-12-18T14:48:00.000Z"),
      userAgent: "<script>alert(1)</script>",
    });

    expect(message.html).toContain("&lt;Ada&gt;");
    expect(message.html).toContain("&lt;script&gt;");
    expect(message.html).not.toContain("<script>");
    expect(message.text).toContain("When: 2026-12-18 14:48 UTC");
  });
});
