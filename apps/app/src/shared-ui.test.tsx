import { Button } from "@repo/ui/button";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("@repo/ui", () => {
  it("é importável pelo app", () => {
    render(<Button appName="app">Ação</Button>);

    expect(screen.getByRole("button", { name: "Ação" })).toBeInTheDocument();
  });
});
