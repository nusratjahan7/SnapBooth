"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExperienceStep } from "@/components/booths/experience-step";
import { STEP_IDS, useBoothStore } from "@/lib/strip/booth-store";
import { cn } from "@/lib/utils";

// Only the step on screen is shipped; the rest arrive when the wizard advances.
const FrameStep = dynamic(
  () => import("@/components/booths/frame-step").then((m) => m.FrameStep),
  { loading: () => <StepLoading label="Loading frames" /> },
);
const CaptureStep = dynamic(
  () => import("@/components/booths/capture-step").then((m) => m.CaptureStep),
  { loading: () => <StepLoading label="Waking the camera" /> },
);
const ReviewStep = dynamic(
  () => import("@/components/booths/review-step").then((m) => m.ReviewStep),
  { loading: () => <StepLoading label="Preparing your shots" /> },
);
const ResultStep = dynamic(
  () => import("@/components/booths/result-step").then((m) => m.ResultStep),
  { loading: () => <StepLoading label="Finishing the strip" /> },
);

function StepLoading({ label }: { label: string }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 py-20 text-[0.58rem] font-semibold tracking-[0.22em] text-ink-soft uppercase"
    >
      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      {label}…
    </p>
  );
}

const STEP_META = [
  {
    label: "Experience",
    title: "Choose your booth",
    description:
      "Pick a layout for the strip you want to print. Duo and Squad booths are on the way.",
  },
  {
    label: "Frame",
    title: "Design the frame",
    description:
      "Give the strip its paper, its color, and its finish. The preview updates as you go.",
  },
  {
    label: "Capture",
    title: "Take your shots",
    description:
      "Say cheese. The camera counts you down and takes every shot for the strip in one go.",
  },
  {
    label: "Review",
    title: "Style your strip",
    description:
      "Give every shot its finish. Retake any frame, then choose the look the whole strip shares.",
  },
  {
    label: "Result",
    title: "Your finished strip",
    description:
      "Add a handwritten caption, stamp the date if you like, and take the print home.",
  },
] as const;

export function BoothWizard() {
  const step = useBoothStore((s) => s.step);
  const layout = useBoothStore((s) => s.layout);
  const frame = useBoothStore((s) => s.frame);
  const shots = useBoothStore((s) => s.shots);
  const next = useBoothStore((s) => s.next);
  const back = useBoothStore((s) => s.back);
  const goTo = useBoothStore((s) => s.goTo);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const [announced, setAnnounced] = useState(false);

  // Resume the saved draft from sessionStorage once we're on the client.
  useEffect(() => {
    void useBoothStore.persist.rehydrate();
  }, []);

  // Move focus to the new step heading so keyboard and screen reader users
  // land in the right place — but not on the very first paint.
  useEffect(() => {
    if (!announced) {
      setAnnounced(true);
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
  }, [step, announced]);

  const canAdvance = useMemo(() => {
    if (step === 0) return layout !== null;
    if (step === 1) return frame !== null;
    if (step === 2) return shots.length > 0;
    if (step === 3) return shots.length > 0;
    return false;
  }, [step, layout, frame, shots.length]);

  const isLast = step === STEP_IDS.length - 1;
  const meta = STEP_META[step] ?? STEP_META[0];
  const progress = ((step + 1) / STEP_IDS.length) * 100;

  return (
    <section
      aria-labelledby="wizard-heading"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-10"
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" && canAdvance && !isLast) {
          event.preventDefault();
          next();
        }
        if (event.key === "ArrowLeft" && step > 0) {
          event.preventDefault();
          back();
        }
      }}
    >
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="eyebrow">Booth setup</p>
          <h1
            id="wizard-heading"
            className="mt-3 text-[clamp(1.7rem,4.2vw,2.6rem)] leading-[1.1] font-medium uppercase tracking-[0.12em]"
          >
            Build your{" "}
            <span className="accent-word text-[1.3em] tracking-normal normal-case">
              strip
            </span>
          </h1>
        </div>

        <ol className="flex items-center gap-3" aria-label="Setup progress">
          {STEP_META.map((item, index) => {
            const done = index < step;
            const active = index === step;
            return (
              <li key={item.label}>
                <button
                  type="button"
                  onClick={() => goTo(index)}
                  aria-current={active ? "step" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 text-[0.58rem] font-semibold tracking-[0.24em] uppercase transition-colors",
                    active
                      ? "text-ink"
                      : done
                        ? "text-ink-soft hover:text-ink"
                        : "text-ink-soft hover:text-ink",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-5 place-items-center border text-[0.55rem]",
                      active
                        ? "border-ink bg-ink text-paper"
                        : done
                          ? "border-ink-soft text-ink-soft"
                          : "border-line-strong text-ink-soft",
                    )}
                  >
                    {index + 1}
                  </span>
                  {item.label}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={STEP_IDS.length}
        aria-valuenow={step + 1}
        className="mt-6 h-px w-full bg-line"
      >
        <div
          className="h-full bg-ink transition-[width] duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-10">
        <h2
          ref={headingRef}
          tabIndex={-1}
          key={meta.title}
          className="font-display text-2xl leading-tight font-medium tracking-[0.04em] uppercase focus:outline-none sm:text-3xl"
        >
          {meta.title}
        </h2>
        <p className="mt-2.5 max-w-[54ch] font-display text-base leading-relaxed text-ink-soft italic sm:text-lg">
          {meta.description}
        </p>
      </div>

      <div
        key={step}
        className="animate-[step-in_0.45s_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
      >
        {step === 0 ? (
          <ExperienceStep />
        ) : step === 1 ? (
          <FrameStep />
        ) : step === 2 ? (
          <CaptureStep />
        ) : step === 3 ? (
          <ReviewStep />
        ) : (
          <ResultStep />
        )}
      </div>

      <div className="mt-12 flex flex-col-reverse items-stretch gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={back}
          disabled={step === 0}
          className="sm:w-auto"
        >
          <ArrowLeft aria-hidden="true" />
          Back
        </Button>

        <div className="flex items-center gap-4">
          <p
            aria-live="polite"
            className="hidden text-[0.58rem] font-semibold tracking-[0.22em] text-ink-soft uppercase sm:block"
          >
            Step {step + 1} of {STEP_IDS.length}
          </p>
          <Button type="button" size="lg" onClick={next} disabled={!canAdvance || isLast}>
            Next
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
