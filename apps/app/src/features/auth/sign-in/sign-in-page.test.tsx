import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { jsonResponse } from "@/test/json-response";
import { mockApi } from "@/test/mock-api";
import { renderRoute } from "@/test/render-route";

const ADA = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const UNCONFIRMED_MESSAGE =
  "Confirm your email address before signing in. Check your inbox for the confirmation link.";

async function openPage() {
  const rendered = renderRoute("/auth/sign-in");
  await screen.findByRole("heading", { level: 1, name: "Sign in to chat-agents" });
  return rendered;
}

function fillForm(email = "ada@example.com", password = "analytical-engine") {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

describe("Sign-in page", () => {
  let fetchMock: MockInstance<typeof fetch>;

  beforeEach(() => {
    fetchMock = mockApi();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows labeled email and password fields and links to sign up and password recovery", async () => {
    await openPage();

    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/auth/forgot-password",
    );
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
  });

  it("only confirms a password change when coming from the reset password page", async () => {
    await openPage();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("requires both fields before calling the API", async () => {
    await openPage();

    submit();

    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("signs in and takes the person to the home page", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, ADA));
    const { router } = await openPage();

    fillForm("  Ada@Example.com ");
    submit();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Welcome, Ada" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/sign-in",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "ada@example.com", password: "analytical-engine" }),
      }),
    );
  });

  it("announces invalid credentials and keeps the person on the page", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(401, { statusCode: 401, message: "Invalid email or password" }),
    );
    const { router } = await openPage();

    fillForm();
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(router.state.location.pathname).toBe("/auth/sign-in");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    await waitFor(() => expect(screen.getByLabelText("Password")).toHaveFocus());
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("explains that an unconfirmed account must confirm the email first", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(403, { statusCode: 403, message: UNCONFIRMED_MESSAGE }),
    );
    await openPage();

    fillForm();
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(UNCONFIRMED_MESSAGE);
  });

  it("explains what to do when the request fails unexpectedly", async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { statusCode: 500 }));
    await openPage();

    fillForm();
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't sign you in right now. Check your connection and try again.",
    );
  });
});
