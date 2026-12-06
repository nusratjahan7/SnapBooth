"use client";

import { Check } from "lucide-react";
import { DEFAULT_FRAME_ID, framesForLayout, getFrame } from "@/lib/strip/frames";
import { getLayout } from "@/lib/strip/layouts";
import { FramePreview } from "@/components/booths/frame-preview";
import { useBoothStore } from "@/lib/strip/booth-store";
import { cn } from "@/lib/utils";

/** Sample photos so the preview shows a real strip, not empty boxes. */
const DEMO_PHOTOS = [
  "/assets/girl.jpeg",
  "/assets/boy.jpeg",
  "/assets/booth.jpeg",
];

function demoPhotos(count: number): (string | null)[] {
  return Array.from(
    { length: count },
    (_, i) => DEMO_PHOTOS[i % DEMO_PHOTOS.length] ?? null,
  );
}

export function FrameStep() {
  const frameId = useBoothStore((s) => s.frame);
  const layoutId = useBoothStore((s) => s.layout);
  const setFrame = useBoothStore((s) => s.setFrame);

  const layout = getLayout(layoutId);
  const frames = framesForLayout(layoutId);
  const selectedFrame = getFrame(frameId) ?? getFrame(DEFAULT_FRAME_ID);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,280px)] lg:items-start lg:gap-12">
      <fieldset className="min-w-0">
        <legend className="sr-only">Choose a frame</legend>

        {frames.length === 0 ? (
          <p className="text-sm text-ink-soft">
            Pick an experience first to see its frames.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {frames.map((frame) => {
              const selected = frame.id === (selectedFrame?.id ?? null);
              return (
                <label
                  key={frame.id}
                  className={cn(
                    "group relative flex cursor-pointer flex-col border p-2 transition-colors duration-300 focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-brand",
                    selected
                      ? "border-ink"
                      : "border-line-strong hover:border-ink/50",
                  )}
                >
                  <input
                    type="radio"
                    name="strip-frame"
                    value={frame.id}
                    checked={selected}
                    onChange={() => setFrame(frame.id)}
                    className="sr-only"
                  />

                  <span className="block bg-surface">
                    <FramePreview
                      frame={frame}
                      photos={demoPhotos(frame.shots)}
                      sizes="150px"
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
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      <aside className="lg:sticky lg:top-24">
        <div className="border border-line">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <span className="text-[0.56rem] font-semibold tracking-[0.26em] text-ink-soft uppercase">
              Live preview
            </span>
            <span className="text-[0.56rem] font-semibold tracking-[0.2em] text-ink-soft uppercase">
              {selectedFrame?.shots ?? 0} shots
            </span>
          </div>

          <div className="bg-surface px-8 py-8">
            {selectedFrame ? (
              <div className="mx-auto w-full max-w-[150px] shadow-strip">
                <FramePreview
                  frame={selectedFrame}
                  photos={demoPhotos(selectedFrame.shots)}
                  sizes="200px"
                />
              </div>
            ) : (
              <p className="text-center text-xs leading-relaxed text-ink-soft">
                Pick a frame to preview your strip.
              </p>
            )}
          </div>

          <dl className="divide-y divide-line text-xs">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                Layout
              </dt>
              <dd className="text-right font-medium">{layout?.name ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                Frame
              </dt>
              <dd className="text-right font-medium">
                {selectedFrame?.name ?? "None"}
              </dd>
            </div>
          </dl>
        </div>

        <p className="mt-4 font-display text-sm leading-relaxed text-ink-soft italic">
          Every frame is drawn in the browser — your strip is stitched together
          on this device.
        </p>
      </aside>
    </div>
  );
}
