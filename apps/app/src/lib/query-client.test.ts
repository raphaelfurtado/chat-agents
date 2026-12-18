import { describe, expect, it } from "vitest";
import { ApiError } from "./api-client";
import { shouldRetryQuery } from "./query-client";

describe("shouldRetryQuery", () => {
  it("does not retry client errors such as a missing session", () => {
    expect(shouldRetryQuery(0, new ApiError(401, null))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError(404, null))).toBe(false);
  });

  it("retries server and network errors twice", () => {
    expect(shouldRetryQuery(0, new ApiError(503, null))).toBe(true);
    expect(shouldRetryQuery(1, new TypeError("Failed to fetch"))).toBe(true);
    expect(shouldRetryQuery(2, new TypeError("Failed to fetch"))).toBe(false);
  });
});
