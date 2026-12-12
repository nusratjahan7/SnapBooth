import type { MDXComponents } from "mdx/types";

/**
 * Default styling for MDX posts. Kept in one place so a new entry only needs
 * plain Markdown.
 */
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    h1: (props) => (
      <h1
        className="mt-10 text-[clamp(1.9rem,4.5vw,2.8rem)] leading-tight font-medium uppercase tracking-[0.1em]"
        {...props}
      />
    ),
    h2: (props) => (
      <h2
        className="mt-10 font-display text-2xl font-medium tracking-[0.04em] uppercase"
        {...props}
      />
    ),
    h3: (props) => (
      <h3
        className="mt-8 font-display text-xl font-medium tracking-[0.04em]"
        {...props}
      />
    ),
    p: (props) => (
      <p className="mt-5 text-base leading-[1.75] text-ink-soft" {...props} />
    ),
    a: (props) => (
      <a
        className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
        {...props}
      />
    ),
    ul: (props) => <ul className="mt-5 list-disc space-y-2 pl-6 text-ink-soft" {...props} />,
    ol: (props) => (
      <ol className="mt-5 list-decimal space-y-2 pl-6 text-ink-soft" {...props} />
    ),
    li: (props) => <li className="leading-relaxed" {...props} />,
    blockquote: (props) => (
      <blockquote
        className="mt-6 border-l-2 border-brand pl-5 font-display text-lg leading-relaxed text-ink-soft italic"
        {...props}
      />
    ),
    code: (props) => (
      <code
        className="border border-line bg-surface px-1.5 py-0.5 text-[0.9em] text-ink"
        {...props}
      />
    ),
    pre: (props) => (
      <pre
        className="mt-6 overflow-x-auto border border-line bg-surface p-4 text-sm text-ink"
        {...props}
      />
    ),
    hr: (props) => <hr className="mt-10 border-line" {...props} />,
    ...components,
  };
}
