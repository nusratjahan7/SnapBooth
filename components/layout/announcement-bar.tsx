import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ANNOUNCEMENT } from "@/lib/content";

export function AnnouncementBar() {
  return (
    <div className="relative z-40 border-b border-line bg-ink text-paper">
      <p className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-4 py-2.5 text-center text-[0.62rem] tracking-[0.16em] uppercase sm:text-[0.68rem]">
        <span className="font-semibold">{ANNOUNCEMENT.label}</span>
        <span aria-hidden="true" className="text-brand-soft/60">
          —
        </span>
        <span className="text-paper/70 normal-case tracking-normal">
          {ANNOUNCEMENT.text}
        </span>
        <Link
          href={ANNOUNCEMENT.href}
          className="inline-flex items-center gap-1 font-semibold text-brand-soft underline decoration-brand-soft/40 decoration-1 underline-offset-4 hover:decoration-brand-soft"
        >
          Open Studio
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </p>
    </div>
  );
}
