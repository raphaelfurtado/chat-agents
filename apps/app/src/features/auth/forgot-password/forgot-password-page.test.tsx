import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { mockApi } from "@/test/mock-api";
import { renderRoute } from "@/test/render-route";

const API_NEUTRAL_MESSAGE =
  "If an account exists for this email, you will receive a password reset link shortly.";
const NEUTRAL_MESSAGE = "If an account exists for this email, you will receive a reset link.";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function openPage() {
  renderRoute("/auth/forgot-password");
  await screen.findByRole("heading", { level: 1, name: "Forgot your password?" });
}

const typeEmail = (value: string) =>
  fireEvent.change(screen.getByLabelText("Email"), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

describe("Forgot password page", () => {
  let fetchMock: MockInstance<typeof fetch>;

  beforeEach(() => {
    fetchMock = mockApi();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a labeled email field and a link back to sign in", async () => {
    await openPage();

    const emailInput = screen.getByLabelText("Email");
    expect(emailInput).toHaveAttribute("type", "email");
    expect(emailInput).toHaveAttribute("autocomplete", "email");
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/auth/sign-in",
    );
  });

  it("validates the email before calling the API", async () => {
    await openPage();

    typeEmail("not-an-email");
    submit();

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires an email", async () => {
    await openPage();

    submit();

    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the email and shows the neutral message in a status region", async () => {
    fetchMock.mockResolvedValue(jsonResponse(202, { message: API_NEUTRAL_MESSAGE }));
    await openPage();

    typeEmail("  Ada@Example.com ");
    submit();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Check your email" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(NEUTRAL_MESSAGE);
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: "Check your email" })).toHaveFocus(),
    );
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/auth/sign-in",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/forgot-password",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "ada@example.com" }),
      }),
    );
  });

  it("shows API validation errors on the email field", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "Validation failed",
        errors: { email: ["Enter a valid email address"] },
      }),
    );
    await openPage();

    typeEmail("ada@example.com");
    submit();

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveFocus());
  });

  it("explains what to do when the request fails unexpectedly", async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { statusCode: 500 }));
    await openPage();

    typeEmail("ada@example.com");
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't send the reset link right now. Check your connection and try again.",
    );
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });
});
