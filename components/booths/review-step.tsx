"use client";

import { useEffect, useMemo } from "react";
import { RotateCcw, Sparkles, SlidersHorizontal } from "lucide-react";
import { FilteredImage } from "@/components/booths/filtered-image";
import { FramePreview } from "@/components/booths/frame-preview";
import { releaseShots } from "@/lib/camera/shots";
import { useFilteredUrls } from "@/lib/filters/use-filtered-urls";
import { DEFAULT_LOOK, FILTERS } from "@/lib/filters/types";
import { STEP_IDS, useBoothStore } from "@/lib/strip/booth-store";
import { getFrame } from "@/lib/strip/frames";
import { cn } from "@/lib/utils";

export function ReviewStep() {
  const shots = useBoothStore((s) => s.shots);
  const look = useBoothStore((s) => s.look);
  const frameId = useBoothStore((s) => s.frame);
  const setFilter = useBoothStore((s) => s.setFilter);
  const setBrightness = useBoothStore((s) => s.setBrightness);
  const setContrast = useBoothStore((s) => s.setContrast);
  const toggleSoftSkin = useBoothStore((s) => s.toggleSoftSkin);
  const toggleVignette = useBoothStore((s) => s.toggleVignette);
  const startRetake = useBoothStore((s) => s.startRetake);
  const clearShots = useBoothStore((s) => s.clearShots);
  const goTo = useBoothStore((s) => s.goTo);
  const setLook = useBoothStore((s) => s.setLook);

  const frame = getFrame(frameId);
  const canvases = useMemo(() => shots.map((shot) => shot.canvas), [shots]);
  const previewUrls = useFilteredUrls(canvases, look);
  // Every filter thumb shows the same shot, so the styles are comparable.
  const reference = shots[0];

  // "Retake all" clears the strip and drops back to capture to start over.
  const retakeAll = () => {
    releaseShots(useBoothStore.getState().shots);
    clearShots();
    goTo(STEP_IDS.indexOf("capture"));
  };

  // Release workers and cached blob URLs when review leaves the screen. The
  // renderer is loaded lazily, so only clean up if it was ever used.
  useEffect(
    () => () => {
      void import("@/lib/filters/renderer")
        .then((module) => module.disposeRenderer())
        .catch(() => {});
    },
    [],
  );

  const dirty =
    look.filter !== DEFAULT_LOOK.filter ||
    look.brightness !== 0 ||
    look.contrast !== 0 ||
    look.softSkin ||
    look.vignette;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start lg:gap-12">
      {/* Shots */}
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4">
          <h3 className="font-display text-lg tracking-[0.06em] uppercase">
            Your shots
          </h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={retakeAll}
              className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
            >
              Retake all
            </button>
          </div>
        </div>

        {shots.length === 0 ? (
          <p className="mt-6 text-sm text-ink-soft">
            No shots yet. Go back and take some.
          </p>
        ) : (
          <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {shots.map((shot, index) => (
              <li
                key={index}
                className="flex flex-col border border-line-strong bg-paper"
              >
                <div className="relative">
                  <FilteredImage
                    source={shot.canvas}
                    look={look}
                    fallbackUrl={shot.url}
                    alt={`Shot ${index + 1} with ${look.filter} filter`}
                    className="aspect-[4/3]"
                  />
                  <span className="absolute top-2 left-2 grid size-5 place-items-center bg-ink/75 text-[0.55rem] font-semibold tracking-[0.08em] text-paper">
                    {index + 1}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => startRetake(index)}
                  className="flex items-center justify-center gap-1.5 border-t border-line-strong px-3 py-2 text-[0.54rem] font-semibold tracking-[0.2em] text-ink-soft uppercase transition-colors hover:bg-ink hover:text-paper"
                >
                  <RotateCcw className="size-3" strokeWidth={1.8} aria-hidden="true" />
                  Retake
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Look */}
      <aside className="lg:sticky lg:top-24">
        <div className="border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-[0.56rem] font-semibold tracking-[0.26em] text-ink-soft uppercase">
              Look
            </span>
            {dirty ? (
              <button
                type="button"
                onClick={() => setLook(DEFAULT_LOOK)}
                className="text-[0.54rem] font-semibold tracking-[0.18em] text-ink-soft uppercase underline decoration-line-strong underline-offset-4 hover:text-ink"
              >
                Reset
              </button>
            ) : null}
          </div>

          <div className="space-y-6 p-4">
            <fieldset>
              <legend className="flex items-center gap-2 text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                <Sparkles className="size-3" strokeWidth={1.6} aria-hidden="true" />
                Filters
              </legend>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {FILTERS.map((filter) => {
                  const active = look.filter === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setFilter(filter.id)}
                      aria-pressed={active}
                      className={cn(
                        "overflow-hidden border text-left transition-colors",
                        active
                          ? "border-ink"
                          : "border-line-strong hover:border-ink",
                      )}
                    >
                      <span className="block aspect-[4/3] bg-surface">
                        {reference ? (
                          <FilteredImage
                            source={reference.canvas}
                            look={{ ...DEFAULT_LOOK, filter: filter.id }}
                            fallbackUrl={reference.url}
                            alt=""
                            className="aspect-[4/3]"
                          />
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          "block px-2 py-1.5 text-[0.52rem] font-semibold tracking-[0.14em] uppercase",
                          active ? "bg-ink text-paper" : "text-ink-soft",
                        )}
                      >
                        {filter.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <span className="flex items-center gap-2 text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                <SlidersHorizontal className="size-3" strokeWidth={1.6} aria-hidden="true" />
                Tone
              </span>
              <Slider
                label="Brightness"
                value={look.brightness}
                onChange={setBrightness}
              />
              <Slider
                label="Contrast"
                value={look.contrast}
                onChange={setContrast}
              />
            </div>

            <div className="flex gap-2">
              <Toggle
                label="Soft skin"
                active={look.softSkin}
                onToggle={toggleSoftSkin}
              />
              <Toggle
                label="Vignette"
                active={look.vignette}
                onToggle={toggleVignette}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 border border-line bg-surface p-6">
          <p className="text-[0.56rem] font-semibold tracking-[0.26em] text-ink-soft uppercase">
            Live preview
          </p>
          {frame && shots.length > 0 ? (
            <div className="mx-auto mt-4 w-full max-w-[170px] shadow-strip">
              <FramePreview
                frame={frame}
                photos={mockPhotos(previewUrls, frame.shots)}
                sizes="220px"
              />
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function mockPhotos(urls: (string | null)[], count: number): (string | null)[] {
  const usable = urls.filter((url): url is string => Boolean(url));
  if (usable.length === 0) return Array.from({ length: count }, () => null);
  return Array.from({ length: count }, (_, i) => usable[i % usable.length] ?? null);
}

type SliderProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
};

function Slider({ label, value, onChange }: SliderProps) {
  return (
    <label className="mt-3 block">
      <span className="flex items-center justify-between text-[0.56rem] font-semibold tracking-[0.18em] text-ink-soft uppercase">
        {label}
        <output className="tabular-nums text-ink">{value > 0 ? `+${value}` : value}</output>
      </span>
      <input
        type="range"
        min={-100}
        max={100}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
        className="mt-2 h-1 w-full cursor-pointer appearance-none rounded-full bg-line-strong accent-ink"
      />
    </label>
  );
}

type ToggleProps = {
  label: string;
  active: boolean;
  onToggle: () => void;
};

function Toggle({ label, active, onToggle }: ToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={cn(
        "flex-1 border px-2.5 py-2 text-[0.54rem] font-semibold tracking-[0.14em] uppercase transition-colors",
        active
          ? "border-ink bg-ink text-paper"
          : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
      )}
    >
      {label}
    </button>
  );
}
