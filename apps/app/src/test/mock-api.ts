import { type Mock, vi } from "vitest";
import { jsonResponse } from "./json-response";

const SESSION_URL = "/api/v1/auth/session";

/**
 * Spies on `fetch` for pages under /auth/*: the session check made by the auth layout answers
 * `session` (401 by default, i.e. signed out), and every other call goes to the returned mock.
 */
export function mockApi(session: () => Response = () => jsonResponse(401, { statusCode: 401 })) {
  const api: Mock<typeof fetch> = vi.fn<typeof fetch>();

  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) =>
    String(input) === SESSION_URL ? Promise.resolve(session()) : api(input, init),
  );

  return api;
}
