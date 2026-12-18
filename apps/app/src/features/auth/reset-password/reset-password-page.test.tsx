import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { jsonResponse } from "@/test/json-response";
import { renderRoute } from "@/test/render-route";

const SUCCESS_BODY = {
  message: "Your password has been changed. Sign in with your new password.",
};
const INVALID_LINK_BODY = {
  statusCode: 400,
  message: "This password reset link is invalid or has expired.",
};
const PASSWORD_CHANGED = "Your password has been changed. Sign in with your new password.";

async function openPage(path = "/auth/reset-password?token=abc123") {
  const rendered = renderRoute(path);
  await screen.findByRole("heading", { level: 1 });
  return rendered;
}

function fillForm(password = "difference-engine", confirmation = password) {
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm new password"), {
    target: { value: confirmation },
  });
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Change password" }));

describe("Reset password page", () => {
  let fetchMock: Mock<typeof fetch>;

  beforeEach(() => {
    // The page is exempt from the session redirect, so every request reaching fetch is its own.
    fetchMock = vi.fn<typeof fetch>();
    vi.spyOn(globalThis, "fetch").mockImplementation(fetchMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows labeled new password and confirmation fields", async () => {
    await openPage();

    expect(screen.getByRole("heading", { level: 1, name: "Choose a new password" })).toBeVisible();
    const password = screen.getByLabelText("New password");
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Confirm new password")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks the submit when the passwords do not match", async () => {
    await openPage();

    fillForm("difference-engine", "different-engine");
    submit();

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm new password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Confirm new password")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires at least 8 characters", async () => {
    await openPage();

    fillForm("short");
    submit();

    expect(await screen.findByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires the confirmation", async () => {
    await openPage();

    fillForm("difference-engine", "");
    submit();

    expect(await screen.findByText("Confirm your password")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the token and passwords and goes to sign in with a confirmation", async () => {
    fetchMock.mockImplementation((input) =>
      Promise.resolve(
        String(input) === "/api/v1/auth/session"
          ? jsonResponse(401, { statusCode: 401 })
          : jsonResponse(200, SUCCESS_BODY),
      ),
    );
    const { router } = await openPage();

    fillForm();
    submit();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Sign in to chat-agents" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/auth/sign-in");
    expect(screen.getByRole("status")).toHaveTextContent(PASSWORD_CHANGED);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/reset-password",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          token: "abc123",
          password: "difference-engine",
          passwordConfirmation: "difference-engine",
        }),
      }),
    );
  });

  it("explains an invalid or expired link and links to a new request", async () => {
    fetchMock.mockResolvedValue(jsonResponse(400, INVALID_LINK_BODY));
    await openPage();

    fillForm();
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This password reset link is invalid or has expired.",
    );
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/auth/forgot-password",
    );
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("shows API validation errors on the fields", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "Validation failed",
        errors: { password: ["Password must be at most 72 characters"] },
      }),
    );
    await openPage();

    fillForm();
    submit();

    expect(await screen.findByText("Password must be at most 72 characters")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("New password")).toHaveFocus());
  });

  it("shows an error with a link to request a new one when the token is missing", async () => {
    await openPage("/auth/reset-password");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This password reset link is invalid or has expired.",
    );
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/auth/forgot-password",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("explains what to do when the request fails unexpectedly", async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { statusCode: 500 }));
    await openPage();

    fillForm();
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't change your password right now. Check your connection and try again.",
    );
    expect(screen.getByRole("button", { name: "Change password" })).toBeEnabled();
  });
});
