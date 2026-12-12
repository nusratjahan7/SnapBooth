import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PenLine } from "lucide-react";

export const metadata: Metadata = {
  title: "Blog",
  description: "Notes from the booth: camera light, group poses, and privacy.",
  alternates: { canonical: "/blog" },
};

const POSTS = [
  {
    slug: "field-notes",
    title: "Field notes: light a laptop camera",
    excerpt:
      "Three cheap fixes for the flat, blue webcam portrait — no ring light required.",
    date: "12 December 2026",
    readingTime: "4 min",
  },
];

export default function BlogPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <p className="eyebrow">Notes from the booth</p>
      <h1 className="mt-3 text-[clamp(1.9rem,5vw,3.2rem)] leading-[1.05] font-medium uppercase tracking-[0.1em]">
        Field{" "}
        <span className="accent-word text-[1.35em] tracking-normal normal-case">
          notes
        </span>
      </h1>
      <p className="mt-4 max-w-[56ch] font-display text-base leading-relaxed text-ink-soft italic sm:text-lg">
        Lighting shortcuts, posing four people into one frame, and keeping a
        long-distance ritual alive. Written while the strips dry.
      </p>

      <ul className="mt-10 divide-y divide-line border-y border-line">
        {POSTS.map((post) => (
          <li key={post.slug}>
            <Link
              href={`/blog/${post.slug}`}
              className="group flex flex-col gap-3 py-6 transition-colors hover:text-brand"
            >
              <span className="flex items-center gap-2 text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                <PenLine className="size-3" aria-hidden="true" />
                {post.date} · {post.readingTime}
              </span>
              <span className="font-display text-2xl leading-tight font-medium tracking-[0.03em]">
                {post.title}
              </span>
              <span className="max-w-[58ch] text-sm leading-relaxed text-ink-soft">
                {post.excerpt}
              </span>
              <span className="inline-flex items-center gap-2 text-[0.56rem] font-semibold tracking-[0.2em] uppercase">
                Read the note
                <ArrowRight
                  className="size-3 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
