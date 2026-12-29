import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PasswordField } from "./password-field";

describe("PasswordField", () => {
  it("shows and hides the password without losing what was typed", () => {
    render(<PasswordField name="password" label="Password" autoComplete="current-password" />);
    const input = screen.getByLabelText("Password");
    fireEvent.change(input, { target: { value: "analytical-engine" } });
    expect(input).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));

    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveValue("analytical-engine");
    expect(screen.queryByRole("button", { name: "Show password" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));

    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveValue("analytical-engine");
  });

  it("does not submit the form when toggled", () => {
    let submitted = false;
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted = true;
        }}
      >
        <PasswordField name="password" label="Password" />
      </form>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));

    expect(submitted).toBe(false);
  });

  it("names the toggle after the field when a form has two passwords", () => {
    render(
      <PasswordField
        name="passwordConfirmation"
        label="Confirm password"
        toggleName="password confirmation"
      />,
    );

    expect(screen.getByRole("button", { name: "Show password confirmation" })).toBeVisible();
  });
});
