import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { mockApi } from "@/test/mock-api";
import { renderRoute } from "@/test/render-route";

const API_GENERIC_MESSAGE =
  "If this email can be used, you will receive a confirmation link shortly.";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fillForm(overrides: Partial<Record<string, string>> = {}) {
  const values = {
    "First name": "Ada",
    "Last name": "Lovelace",
    Email: "ada@example.com",
    Password: "analytical-engine",
    "Confirm password": "analytical-engine",
    ...overrides,
  };

  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Create account" }));

describe("Sign-up page", () => {
  let fetchMock: MockInstance<typeof fetch>;

  beforeEach(() => {
    fetchMock = mockApi();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the five labeled fields", async () => {
    renderRoute("/auth/sign-up");

    await screen.findByRole("heading", { level: 1, name: "Create your account" });
    expect(screen.getByLabelText("First name")).toHaveAttribute("autocomplete", "given-name");
    expect(screen.getByLabelText("Last name")).toHaveAttribute("autocomplete", "family-name");
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Confirm password")).toHaveAttribute("type", "password");
  });

  it("links to the sign-in page", async () => {
    renderRoute("/auth/sign-up");

    await screen.findByRole("heading", { level: 1, name: "Create your account" });
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/auth/sign-in");
  });

  it("blocks submission when the passwords do not match", async () => {
    renderRoute("/auth/sign-up");
    await screen.findByRole("heading", { level: 1, name: "Create your account" });

    fillForm({ "Confirm password": "something-else" });
    submit();

    const confirm = screen.getByLabelText("Confirm password");
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(confirm).toHaveAttribute("aria-invalid", "true");
    expect(confirm).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("validates required fields and the password length before calling the API", async () => {
    renderRoute("/auth/sign-up");
    await screen.findByRole("heading", { level: 1, name: "Create your account" });

    fillForm({ "First name": "", Password: "short", "Confirm password": "short" });
    submit();

    expect(await screen.findByText("First name is required")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(screen.getByLabelText("First name")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the form and shows the same confirmation message after a 202", async () => {
    fetchMock.mockResolvedValue(jsonResponse(202, { message: API_GENERIC_MESSAGE }));
    renderRoute("/auth/sign-up");
    await screen.findByRole("heading", { level: 1, name: "Create your account" });

    fillForm();
    submit();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Check your email" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "If ada@example.com can be used for a new account, we sent a confirmation link to it.",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/sign-up",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          firstName: "Ada",
          lastName: "Lovelace",
          email: "ada@example.com",
          password: "analytical-engine",
          passwordConfirmation: "analytical-engine",
        }),
      }),
    );
  });

  it("shows API validation errors next to their fields", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "Validation failed",
        errors: { email: ["Enter a valid email address"] },
      }),
    );
    renderRoute("/auth/sign-up");
    await screen.findByRole("heading", { level: 1, name: "Create your account" });

    fillForm();
    submit();

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveFocus());
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("explains what to do when the request fails unexpectedly", async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { statusCode: 500 }));
    renderRoute("/auth/sign-up");
    await screen.findByRole("heading", { level: 1, name: "Create your account" });

    fillForm();
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't create your account right now. Check your connection and try again.",
    );
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
  });
});
