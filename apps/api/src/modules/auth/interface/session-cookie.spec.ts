import { describe, expect, it } from "vitest";
import { readSessionToken } from "./session-cookie";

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
