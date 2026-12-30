import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { jsonResponse } from "@/test/json-response";
import { renderRoute } from "@/test/render-route";

const ADA = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

describe("Confirm account page", () => {
  let fetchMock: MockInstance<typeof fetch>;

  beforeEach(() => {
    fetchMock = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("announces that the account is being confirmed while the request runs", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderRoute("/auth/confirm-account?token=abc");

    expect(await screen.findByRole("status")).toHaveTextContent("Confirming your account…");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/confirm-account",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ token: "abc" }) }),
    );
  });

  it("takes the person to the home page and greets them after confirming", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, ADA));
    const { router } = renderRoute("/auth/confirm-account?token=abc");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
    // The session returned by the confirmation is reused; it is not fetched again.
    const authCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes("/auth/"));
    expect(authCalls).toHaveLength(1);
  });

  it("explains that an invalid or expired link cannot be used and links to sign up", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "This confirmation link is invalid or has expired.",
      }),
    );
    renderRoute("/auth/confirm-account?token=expired");

    expect(
      await screen.findByRole("heading", { level: 1, name: "This link can't be used" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This confirmation link is invalid or has expired.",
    );
    expect(screen.getByRole("link", { name: "Sign up again" })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
  });

  it("shows the invalid link message without calling the API when the token is missing", async () => {
    renderRoute("/auth/confirm-account");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This confirmation link is invalid or has expired.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tells the person to try the link again when the request fails unexpectedly", async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { statusCode: 500 }));
    renderRoute("/auth/confirm-account?token=abc");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't confirm your account right now. Open the link from your email again in a moment.",
    );
    expect(screen.getByRole("link", { name: "Sign up again" })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
  });
});
