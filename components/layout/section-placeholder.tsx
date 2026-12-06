import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SECTION_PAGES } from "@/lib/content";

type SectionPlaceholderProps = {
  slug: string;
};

export function SectionPlaceholder({ slug }: SectionPlaceholderProps) {
  const page = SECTION_PAGES.find((entry) => entry.slug === slug);

  if (!page) {
    return null;
  }

  return (
    <section className="mx-auto flex min-h-[62vh] max-w-3xl flex-col justify-center px-4 py-20 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.16em] text-ink-soft uppercase">
        Coming in the next module
      </p>
      <h1 className="mt-3 text-[clamp(2.1rem,5.6vw,3.4rem)] leading-[1.04] font-semibold">
        {page.title.replace(page.accent, "")}{" "}
        <span className="accent-word">{page.accent}</span>
      </h1>
      <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-ink-soft sm:text-lg">
        {page.body}
      </p>
      <div className="mt-8">
        <Button asChild variant="secondary" size="lg">
          <Link href={page.action.href}>
            {page.action.label}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
