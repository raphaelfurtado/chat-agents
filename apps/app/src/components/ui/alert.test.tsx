import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Alert } from "./alert";

describe("Alert", () => {
  it("interrupts for errors", () => {
    render(<Alert variant="error">Invalid email or password</Alert>);

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("announces successes politely", () => {
    render(<Alert variant="success">Your password has been changed.</Alert>);

    expect(screen.getByRole("status")).toHaveTextContent("Your password has been changed.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
