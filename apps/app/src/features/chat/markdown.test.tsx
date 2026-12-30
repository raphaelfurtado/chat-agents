import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "./markdown";

describe("Markdown", () => {
  it("never turns HTML from the model into elements", () => {
    const { container } = render(
      <Markdown>
        {'Hi <script>alert(1)</script> <img src="https://evil.example/x.png"> <b>x</b>'}
      </Markdown>,
    );

    expect(container.querySelector("script, img, b")).toBeNull();
  });

  it("leaves javascript: links without an address", () => {
    const { container } = render(<Markdown>{"[click me](javascript:alert(1))"}</Markdown>);

    expect(screen.getByText("click me")).toBeInTheDocument();
    expect(container.querySelector("a")).toBeNull();
  });

  it("does not load images, only describes them", () => {
    const { container } = render(
      <Markdown>{"![a chart](https://evil.example/leak.png)"}</Markdown>,
    );

    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("[Image not shown: a chart]");
  });

  it("renders tables, lists and safe links", () => {
    render(<Markdown>{"- one\n\n[docs](https://example.com)\n\n| a |\n|---|\n| b |"}</Markdown>);

    expect(screen.getByRole("listitem")).toHaveTextContent("one");
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "docs" })).toHaveAttribute(
      "rel",
      expect.stringContaining("noopener"),
    );
  });
});
