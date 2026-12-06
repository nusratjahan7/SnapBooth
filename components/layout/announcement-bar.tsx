import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ANNOUNCEMENT } from "@/lib/content";

export function AnnouncementBar() {
  return (
    <div className="relative z-40 border-b border-line bg-paper">
      <p className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 px-4 py-2 text-center text-[0.7rem] leading-snug sm:text-xs">
        <span className="font-semibold">{ANNOUNCEMENT.label}:</span>
        <span className="text-ink-soft">{ANNOUNCEMENT.text}</span>
        <Link
          href={ANNOUNCEMENT.href}
          className="inline-flex items-center gap-1 font-semibold text-brand underline decoration-brand/40 decoration-2 underline-offset-4 hover:decoration-brand"
        >
          Open Studio
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </p>
    </div>
  );
}
