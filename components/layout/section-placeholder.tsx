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
    <section className="mx-auto flex min-h-[62vh] max-w-3xl flex-col justify-center px-4 py-20 sm:px-6 lg:px-10">
      <p className="text-[0.62rem] font-semibold tracking-[0.3em] text-ink-soft uppercase">
        Coming in the next module
      </p>
      <h1 className="mt-5 text-[clamp(1.9rem,5vw,3.1rem)] leading-[1.14] font-medium uppercase tracking-[0.14em]">
        {page.headline.before}{" "}
        <span className="accent-word text-[1.5em] tracking-normal normal-case">
          {page.headline.accent}
        </span>
      </h1>
      <p className="mt-6 max-w-[52ch] font-display text-lg leading-[1.6] text-ink-soft italic sm:text-xl">
        {page.body}
      </p>
      <div className="mt-9">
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
