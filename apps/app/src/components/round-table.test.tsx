import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RoundTable } from "./round-table";

function seatLabels() {
  const { container } = render(<RoundTable scene="open" />);
  return [...container.querySelectorAll("[data-seat]")].map((seat) => seat.textContent);
}

describe("RoundTable", () => {
  it("keeps a seat open for the visitor", () => {
    expect(seatLabels()).toEqual(["CEO", "CMO", "CTO", "You"]);
  });

  it("is hidden from assistive technology", () => {
    const { container } = render(<RoundTable scene="empty" />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
