import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RoundTable } from "./round-table";

function seatLabels(name?: string) {
  const { container } = render(<RoundTable scene={name ? "seated" : "open"} name={name} />);
  return [...container.querySelectorAll("[data-seat]")].map((seat) => seat.textContent);
}

describe("RoundTable", () => {
  it("keeps a seat open for the visitor", () => {
    expect(seatLabels()).toEqual(["CEO", "CMO", "CTO", "You"]);
  });

  it("seats the signed-in person and shortens names that do not fit", () => {
    expect(seatLabels("Ada").at(-1)).toBe("Ada");
    expect(seatLabels("Maximiliano-Alexander").at(-1)).toBe("Maximili…");
  });

  it("is hidden from assistive technology", () => {
    const { container } = render(<RoundTable scene="empty" />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
