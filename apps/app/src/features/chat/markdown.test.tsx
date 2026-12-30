import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Markdown } from "./markdown";

describe("Markdown", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("names the language of a code block and copies it", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<Markdown>{"```sql\nselect 1;\n```"}</Markdown>);

    expect(screen.getByText("sql")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));

    expect(await screen.findByText("Copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("select 1;");
  });

  it("says when the browser does not let it copy", async () => {
    vi.stubGlobal("navigator", {});
    render(<Markdown>{"```\nplain\n```"}</Markdown>);
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));

    expect(await screen.findByText("Couldn't copy")).toBeInTheDocument();
  });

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
