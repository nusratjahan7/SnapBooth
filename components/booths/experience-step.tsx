"use client";

import Link from "next/link";
import { Check, Users } from "lucide-react";
import { BOOTH_MODES, LAYOUTS } from "@/lib/strip/layouts";
import { FRAMES, framesForLayout } from "@/lib/strip/frames";
import { FramePreview } from "@/components/booths/frame-preview";
import { useBoothStore } from "@/lib/strip/booth-store";
import { cn } from "@/lib/utils";

/**
 * One representative frame per layout, used for the card thumbnails. Every
 * layout renders at the same height so the card text lines up across cards.
 */
const LAYOUT_PREVIEW: Record<string, string> = Object.fromEntries(
  LAYOUTS.map((layout) => [
    layout.id,
    framesForLayout(layout.id)[0]?.id ?? FRAMES[0]?.id ?? "",
  ]),
);

const PREVIEW_HEIGHT = 132;

export function ExperienceStep() {
  const layout = useBoothStore((s) => s.layout);
  const setLayout = useBoothStore((s) => s.setLayout);

  return (
    <div className="flex flex-col gap-10">
      <fieldset>
        <legend className="sr-only">Choose a booth experience</legend>

        <div className="grid gap-5 sm:grid-cols-3">
          {LAYOUTS.map((option, index) => {
            const selected = layout === option.id;
            const previewFrame = FRAMES.find(
              (frame) => frame.id === LAYOUT_PREVIEW[option.id],
            );
            return (
              <label
                key={option.id}
                className={cn(
                  "group relative flex cursor-pointer flex-col border p-5 transition-colors duration-300 focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-brand",
                  selected
                    ? "border-ink bg-surface"
                    : "border-line-strong bg-paper hover:border-ink/50",
                )}
              >
                <input
                  type="radio"
                  name="booth-layout"
                  value={option.id}
                  checked={selected}
                  onChange={() => setLayout(option.id)}
                  className="sr-only"
                />

                <span className="flex items-start justify-between gap-3">
                  <span className="text-[0.58rem] font-semibold tracking-[0.28em] text-ink-soft uppercase">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-5 place-items-center border transition-colors",
                      selected
                        ? "border-ink bg-ink text-paper"
                        : "border-line-strong text-transparent",
                    )}
                  >
                    <Check className="size-3" strokeWidth={2.4} />
                  </span>
                </span>

                <span
                  className="mt-4 flex items-center justify-center"
                  style={{ height: PREVIEW_HEIGHT }}
                >
                  {previewFrame ? (
                    <span
                      className="block shadow-strip"
                      style={{
                        height: PREVIEW_HEIGHT,
                        width: PREVIEW_HEIGHT * previewFrame.aspect,
                      }}
                    >
                      <FramePreview
                        frame={previewFrame}
                        sizes="120px"
                        className="h-full"
                      />
                    </span>
                  ) : null}
                </span>

                <span className="mt-5 block font-display text-xl leading-tight font-medium tracking-[0.05em] uppercase">
                  {option.name}
                </span>
                <span className="mt-1.5 block font-display text-sm text-ink-soft italic">
                  {option.tagline}
                </span>
                <span className="mt-3 block text-xs leading-relaxed text-ink-soft">
                  {option.description}
                </span>
                <span className="mt-4 block text-[0.58rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                  {framesForLayout(option.id).length} frames
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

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
