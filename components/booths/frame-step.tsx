"use client";

import { FramePicker, demoPhotos } from "@/components/booths/frame-picker";
import { FramePreview } from "@/components/booths/frame-preview";
import { DEFAULT_FRAME_ID, framesForLayout, getFrame } from "@/lib/strip/frames";
import { getLayout } from "@/lib/strip/layouts";
import { useBoothStore } from "@/lib/strip/booth-store";

export function FrameStep() {
  const frameId = useBoothStore((s) => s.frame);
  const layoutId = useBoothStore((s) => s.layout);
  const setFrame = useBoothStore((s) => s.setFrame);

  const layout = getLayout(layoutId);
  const frames = framesForLayout(layoutId);
  const selectedFrame = getFrame(frameId) ?? getFrame(DEFAULT_FRAME_ID);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,280px)] lg:items-start lg:gap-12">
      <div className="min-w-0">
        <FramePicker
          frames={frames}
          selectedFrameId={selectedFrame?.id ?? null}
          onSelect={setFrame}
          name="strip-frame"
          sizes="150px"
        />
      </div>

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
