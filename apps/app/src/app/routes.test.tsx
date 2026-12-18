import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "@/test/render-route";

describe("routes", () => {
  it("redirects the root to the sign-up page", async () => {
    const { router } = renderRoute("/");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Create your account" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/auth/sign-up");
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
