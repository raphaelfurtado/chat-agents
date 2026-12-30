import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * HTML in the text is shown as text, and unsafe links lose their address (both are defaults of
 * react-markdown). Images are never loaded: an address written by the model could leak data.
 */
const components: Components = {
  a: ({ href, children }) =>
    href ? (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  img: ({ alt }) => (
    <span className="text-muted-foreground">[Image not shown: {alt || "no description"}]</span>
  ),
  table: ({ children }) => (
    // Focusable, so the keyboard can scroll a wide table.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <section tabIndex={0} aria-label="Table" className="overflow-x-auto">
      <table>{children}</table>
    </section>
  ),
};

/** Headings inside an answer start below the page's own. */
const HEADINGS: Components = {
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
  h3: ({ children }) => <h4>{children}</h4>,
  h4: ({ children }) => <h5>{children}</h5>,
};

const PLUGINS = [remarkGfm];
const COMPONENTS = { ...HEADINGS, ...components };

export const Markdown = memo(function Markdown({ children }: { children: string }) {
  return (
    <div className="answer-text">
      <ReactMarkdown remarkPlugins={PLUGINS} components={COMPONENTS}>
        {children}
      </ReactMarkdown>
    </div>
  );
});
