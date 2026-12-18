import { describe, expect, it } from "vitest";
import { clearSessionCookie, readSessionToken } from "./session-cookie";

describe("readSessionToken", () => {
  it.each([
    [undefined, null],
    ["", null],
    ["theme=light", null],
    ["session=", null],
    ["session=abc", "abc"],
    ["theme=light; session=abc-123_x; other=1", "abc-123_x"],
    ["my_session=nope; session=yes", "yes"],
  ])("reads %j as %j", (header, expected) => {
    expect(readSessionToken(header)).toBe(expected);
  });
});

describe("clearSessionCookie", () => {
  it("expires the session cookie with the attributes it was set with", () => {
    expect(clearSessionCookie()).toBe(
      "session=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax",
    );
  });
});
