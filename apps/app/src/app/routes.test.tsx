import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { jsonResponse } from "@/test/json-response";
import { renderRoute } from "@/test/render-route";

const ADA = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

describe("routes", () => {
  let fetchMock: MockInstance<typeof fetch>;

  beforeEach(() => {
    fetchMock = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends the root to the private home", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, ADA));
    const { router } = renderRoute("/");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/auth/session", expect.anything());
  });

  it.each(["/app", "/app/anything/else"])(
    "redirects %s to sign in without a valid session",
    async (path) => {
      fetchMock.mockResolvedValue(jsonResponse(401, { statusCode: 401, message: "Unauthorized" }));
      const { router } = renderRoute(path);

      await vi.waitFor(() => expect(router.state.location.pathname).toBe("/auth/sign-in"));
      expect(screen.queryByRole("heading", { name: /Welcome/ })).not.toBeInTheDocument();
    },
  );

  it("shows a not found page for unknown private paths when signed in", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, ADA));
    renderRoute("/app/does-not-exist");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
  });

  it("offers a retry instead of signing the person out when the session check fails", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(503, { statusCode: 503 }));
    const { router } = renderRoute("/app");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't check your session. Check your connection and try again.",
    );
    expect(router.state.location.pathname).toBe("/app");

    fetchMock.mockResolvedValueOnce(jsonResponse(200, ADA));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" }),
    ).toBeInTheDocument();
  });

  it("shows a not found page for unknown paths", async () => {
    renderRoute("/does-not-exist");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to sign up" })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
  });
});
