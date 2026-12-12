"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { framesForLayout } from "@/lib/strip/frames";
import type { SoloLayoutId, StripLayout } from "@/lib/strip/types";
import { cn } from "@/lib/utils";

const PREVIEW_HEIGHT = 132;

type LayoutCardsProps = {
  layouts: readonly StripLayout[];
  selected: SoloLayoutId | null;
  onSelect?: (layoutId: SoloLayoutId) => void;
  disabled?: boolean;
  name?: string;
  legend?: string;
};

/**
 * The solo booth's layout cards, shared with the together room selector.
 * Without `onSelect` the same cards render read-only for guests.
 */
export function LayoutCards({
  layouts,
  selected,
  onSelect,
  disabled = false,
  name = "booth-layout",
  legend = "Choose a booth experience",
}: LayoutCardsProps) {
  const interactive = Boolean(onSelect);

  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="grid gap-5 sm:grid-cols-3">
        {layouts.map((option, index) => {
          const isSelected = selected === option.id;
          const previewFrame = framesForLayout(option.id)[0];

          const content = (
            <>
              <span className="flex items-start justify-between gap-3">
                <span className="text-[0.58rem] font-semibold tracking-[0.28em] text-ink-soft uppercase">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-5 place-items-center border transition-colors",
                    isSelected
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
                    <Image
                      src={`/frames-thumb/${previewFrame.id}.png`}
                      alt=""
                      width={Math.round(PREVIEW_HEIGHT * previewFrame.aspect * 2)}
                      height={PREVIEW_HEIGHT * 2}
                      sizes="120px"
                      className="h-full w-full object-contain"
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
            </>
          );

          return interactive ? (
            <label
              key={option.id}
              className={cn(
                "group relative flex cursor-pointer flex-col border p-5 transition-colors duration-300 focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-brand",
                isSelected
                  ? "border-ink bg-surface"
                  : "border-line-strong bg-paper hover:border-ink/50",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.id}
                checked={isSelected}
                onChange={() => onSelect?.(option.id as SoloLayoutId)}
                className="sr-only"
              />
              {content}
            </label>
          ) : (
            <div
              key={option.id}
              aria-current={isSelected ? "true" : undefined}
              className={cn(
                "relative flex flex-col border p-5 transition-colors duration-300",
                isSelected
                  ? "border-ink bg-surface"
                  : "border-line-strong bg-paper",
              )}
            >
              {content}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
