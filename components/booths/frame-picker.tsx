"use client";

import { Check, Lightbulb } from "lucide-react";
import { FramePreview } from "@/components/booths/frame-preview";
import type { StripFrame } from "@/lib/strip/types";
import { cn } from "@/lib/utils";

export const DEMO_PHOTOS = [
  "/assets/girl.jpeg",
  "/assets/boy.jpeg",
  "/assets/booth.jpeg",
];

export function demoPhotos(count: number): (string | null)[] {
  return Array.from(
    { length: count },
    (_, index) => DEMO_PHOTOS[index % DEMO_PHOTOS.length] ?? null,
  );
}

type FramePickerProps = {
  frames: readonly StripFrame[];
  selectedFrameId: string | null;
  onSelect?: (frameId: string) => void;
  onSuggest?: (frameId: string) => void;
  disableSelection?: boolean;
  suggestedNames?: (frameId: string) => string[];
  name?: string;
  sizes?: string;
  emptyLabel?: string;
};

/**
 * Frame swatches shared by the solo frame step and the together room selector.
 * Guests can suggest a frame without being able to select it.
 */
export function FramePicker({
  frames,
  selectedFrameId,
  onSelect,
  onSuggest,
  disableSelection = false,
  suggestedNames,
  name = "strip-frame",
  sizes = "150px",
  emptyLabel = "Pick an experience first to see its frames.",
}: FramePickerProps) {
  if (frames.length === 0) {
    return <p className="text-sm text-ink-soft">{emptyLabel}</p>;
  }

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Choose a frame</legend>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {frames.map((frame) => {
          const selected = frame.id === selectedFrameId;
          const suggestions = suggestedNames?.(frame.id) ?? [];

          const swatch = (
            <>
              <span className="block bg-surface">
                <FramePreview
                  frame={frame}
                  photos={demoPhotos(frame.shots)}
                  sizes={sizes}
                />
              </span>
              <span className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[0.58rem] font-semibold tracking-[0.18em] uppercase">
                  {frame.name}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-4 shrink-0 place-items-center border",
                    selected
                      ? "border-ink bg-ink text-paper"
                      : "border-line-strong text-transparent",
                  )}
                >
                  <Check className="size-2.5" strokeWidth={2.6} />
                </span>
              </span>
            </>
          );

          return (
            <div key={frame.id} className="flex min-w-0 flex-col">
              {onSelect ? (
                <label
                  className={cn(
                    "group relative flex cursor-pointer flex-col border p-2 transition-colors duration-300 focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-brand",
                    selected
                      ? "border-ink"
                      : "border-line-strong hover:border-ink/50",
                    disableSelection && "cursor-not-allowed opacity-60",
                  )}
                >
                  <input
                    type="radio"
                    name={name}
                    value={frame.id}
                    checked={selected}
                    onChange={() => onSelect(frame.id)}
                    className="sr-only"
                  />
                  {swatch}
                </label>
              ) : (
                <div
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "relative flex flex-col border p-2",
                    selected ? "border-ink" : "border-line-strong",
                  )}
                >
                  {swatch}
                </div>
              )}

              {suggestions.length > 0 ? (
                <span className="mt-1.5 inline-flex items-center gap-1 text-[0.52rem] font-semibold tracking-[0.12em] text-brand uppercase">
                  <Lightbulb className="size-2.5" aria-hidden="true" />
                  Suggested by {suggestions.join(", ")}
                </span>
              ) : null}

              {onSuggest ? (
                <button
                  type="button"
                  onClick={() => onSuggest(frame.id)}
                  className="mt-1.5 self-start text-[0.52rem] font-semibold tracking-[0.14em] text-ink-soft uppercase underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
                >
                  Suggest this
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
