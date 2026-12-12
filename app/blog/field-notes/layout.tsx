import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function BlogPostLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <Link
        href="/blog"
        className="inline-flex items-center gap-2 text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3" aria-hidden="true" />
        All notes
      </Link>
      <div className="mt-6">{children}</div>
    </article>
  );
}
