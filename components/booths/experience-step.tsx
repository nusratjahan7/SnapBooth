"use client";

import Link from "next/link";
import { Users } from "lucide-react";
import { LayoutCards } from "@/components/booths/layout-cards";
import { BOOTH_MODES, LAYOUTS } from "@/lib/strip/layouts";
import { useBoothStore } from "@/lib/strip/booth-store";
import type { SoloLayoutId } from "@/lib/strip/types";

export function ExperienceStep() {
  const layout = useBoothStore((s) => s.layout);
  const setLayout = useBoothStore((s) => s.setLayout);

  return (
    <div className="flex flex-col gap-10">
      <LayoutCards
        layouts={LAYOUTS}
        selected={layout as SoloLayoutId | null}
        onSelect={setLayout}
      />

      <div>
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-6">
          <h3 className="font-display text-lg tracking-[0.06em] uppercase">
            Together booths
          </h3>
          <span className="text-[0.58rem] font-semibold tracking-[0.24em] text-ink-soft uppercase">
            2–4 people
          </span>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {BOOTH_MODES.map((mode) => (
            <Link
              key={mode.id}
              href={`/together?mode=${mode.id}`}
              className="group relative flex flex-col border border-line-strong bg-paper p-5 transition-colors duration-300 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brand"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="font-display text-xl leading-tight font-medium tracking-[0.05em] uppercase">
                  {mode.name}
                </span>
                <span className="inline-flex items-center gap-1.5 border border-line-strong px-2 py-1 text-[0.52rem] font-semibold tracking-[0.2em] text-ink-soft uppercase transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-paper">
                  <Users className="size-2.5" strokeWidth={2} aria-hidden="true" />
                  Create room
                </span>
              </span>
              <span className="mt-3 text-xs leading-relaxed text-ink-soft">
                {mode.description}
              </span>
              <span className="mt-4 text-[0.58rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                {mode.capacity}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
