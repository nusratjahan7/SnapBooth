"use client";

import { CameraOff, Lock, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CameraError } from "@/lib/camera/types";

type CameraRecoveryProps = {
  error: CameraError;
  onRetry: () => void;
};

const ICONS = {
  denied: Lock,
  insecure: ShieldAlert,
  "not-found": CameraOff,
  busy: CameraOff,
  unsupported: CameraOff,
  unknown: ShieldAlert,
} as const;

/**
 * Friendly recovery card shown when the camera can't start.
 *
 * The steps are already tailored to the visitor's browser by
 * `describeCameraError`, so this stays purely presentational.
 */
export function CameraRecovery({ error, onRetry }: CameraRecoveryProps) {
  const Icon = ICONS[error.kind] ?? ShieldAlert;
  const canRetry = error.kind !== "insecure" && error.kind !== "unsupported";

  return (
    <div
      role="alert"
      className="border border-line-strong bg-surface p-6 sm:p-8"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center border border-line-strong text-brand"
        >
          <Icon className="size-5" strokeWidth={1.5} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg leading-tight font-medium tracking-[0.04em] uppercase">
            {error.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {error.body}
          </p>
        </div>
      </div>

      <ol className="mt-5 space-y-2.5 border-t border-line pt-5">
        {error.steps.map((step, index) => (
          <li key={step} className="flex gap-3 text-sm leading-relaxed text-ink">
            <span
              aria-hidden="true"
              className={cn(
                "grid size-5 shrink-0 place-items-center border border-line-strong",
                "text-[0.6rem] font-semibold tracking-[0.1em] text-ink-soft",
              )}
            >
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      {canRetry ? (
        <Button type="button" onClick={onRetry} className="mt-6 w-full sm:w-auto">
          Try again
        </Button>
      ) : null}
    </div>
  );
}
