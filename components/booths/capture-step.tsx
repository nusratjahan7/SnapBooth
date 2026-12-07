"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CameraRecovery } from "@/components/booths/camera-recovery";
import { CameraStage, useResumeVideo } from "@/components/booths/camera-stage";
import { captureFrame } from "@/lib/camera/crop";
import { primeShutter, playShutter } from "@/lib/camera/shutter";
import { useCamera } from "@/lib/camera/use-camera";
import { useBoothStore } from "@/lib/strip/booth-store";
import { getFrame } from "@/lib/strip/frames";
import type { TimerSeconds } from "@/lib/camera/types";
import { cn } from "@/lib/utils";

const TIMER_OPTIONS: TimerSeconds[] = [3, 5, 10];
/** Breathing room between shots, so people can reset their pose. */
const PAUSE_BETWEEN_MS = 1000;

type Phase = "idle" | "counting" | "between" | "done";

export function CaptureStep() {
  const frameId = useBoothStore((s) => s.frame);
  const timerSeconds = useBoothStore((s) => s.timerSeconds);
  const soundEnabled = useBoothStore((s) => s.soundEnabled);
  const shots = useBoothStore((s) => s.shots);
  const setTimerSeconds = useBoothStore((s) => s.setTimerSeconds);
  const toggleSound = useBoothStore((s) => s.toggleSound);
  const addShot = useBoothStore((s) => s.addShot);
  const clearShots = useBoothStore((s) => s.clearShots);

  const frame = getFrame(frameId);
  const total = frame?.shots ?? 4;

  const { status, error, devices, deviceId, videoRef, start, selectDevice } =
    useCamera();
  useResumeVideo(videoRef, status === "ready");

  const [phase, setPhase] = useState<Phase>("idle");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flaring, setFlaring] = useState(false);

  // Bumped on cancel/unmount so in-flight async loops stop cleanly.
  const runIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  // Ask for the camera once the step is on screen.
  useEffect(() => {
    void start();
    // Only on first mount; switching devices goes through selectDevice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  // Never leave a countdown running when the check unmounts.
  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      clearTimers();
    };
  }, []);

  const wait = (ms: number, runId: number) =>
    new Promise<boolean>((resolve) => {
      const id = window.setTimeout(
        () => resolve(runIdRef.current === runId),
        ms,
      );
      timersRef.current.push(id);
    });

  const flash = () => {
    setFlaring(true);
    const id = window.setTimeout(() => setFlaring(false), 420);
    timersRef.current.push(id);
  };

  /**
   * Take every remaining shot in one countdown sequence.
   *
   * Resuming picks up where the last sequence stopped, so a refresh of the page
   * (or a later revisit) only asks for the shots that are still missing.
   */
  const runSequence = async () => {
    const video = videoRef.current;
    if (!video) return;

    primeShutter();

    const startAt = Math.min(shots.length, total);

    const runId = runIdRef.current + 1;
    runIdRef.current = runId;
    setPhase("counting");

    for (let shot = startAt; shot < total; shot += 1) {
      for (let n = timerSeconds; n >= 1; n -= 1) {
        if (runIdRef.current !== runId) return;
        setCountdown(n);
        const alive = await wait(1000, runId);
        if (!alive) return;
      }

      setCountdown(null);
      flash();
      if (soundEnabled) playShutter();

      try {
        addShot(captureFrame(video));
      } catch {
        setPhase("idle");
        return;
      }

      if (shot < total - 1) {
        setPhase("between");
        const alive = await wait(PAUSE_BETWEEN_MS, runId);
        if (!alive) return;
        setPhase("counting");
      }
    }

    setPhase("done");
  };

  const cancel = () => {
    runIdRef.current += 1;
    clearTimers();
    setCountdown(null);
    setFlaring(false);
    setPhase("idle");
  };

  const busy = phase === "counting" || phase === "between";
  const complete = shots.length >= total;
  const caption =
    busy || complete
      ? `Shot ${Math.min(shots.length + (busy ? 1 : 0), total)} of ${total}`
      : undefined;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:items-start lg:gap-10">
      <div className="min-w-0">
        {error ? (
          <CameraRecovery error={error} onRetry={() => void start()} />
        ) : (
          <>
            <CameraStage
              videoRef={videoRef}
              countdown={countdown}
              flaring={flaring}
              caption={caption}
            >
              {status === "requesting" ? (
                <div className="absolute inset-0 grid place-items-center bg-ink/85">
                  <p className="text-[0.6rem] font-semibold tracking-[0.28em] text-paper uppercase">
                    Waking the camera…
                  </p>
                </div>
              ) : null}
            </CameraStage>

            {devices.length > 1 ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[0.56rem] font-semibold tracking-[0.24em] text-ink-soft uppercase">
                  Camera
                </span>
                {devices.map((device, index) => (
                  <button
                    key={device.id || index}
                    type="button"
                    onClick={() => void selectDevice(device.id)}
                    aria-pressed={device.id === deviceId}
                    className={cn(
                      "border px-3 py-1.5 text-[0.56rem] font-semibold tracking-[0.18em] uppercase transition-colors",
                      device.id === deviceId
                        ? "border-ink bg-ink text-paper"
                        : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                    )}
                  >
                    {device.label}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="mt-6 flex items-center gap-2" aria-label="Shot progress">
              {Array.from({ length: total }, (_, index) => {
                const filled = index < shots.length;
                const active = busy && index === shots.length;
                return (
                  <span
                    key={index}
                    aria-hidden="true"
                    className={cn(
                      "size-2.5 rounded-full border transition-colors",
                      filled
                        ? "border-ink bg-ink"
                        : active
                          ? "border-brand bg-brand"
                          : "border-line-strong bg-transparent",
                    )}
                  />
                );
              })}
              <span className="ml-2 text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                {shots.length} / {total} captured
              </span>
            </div>
          </>
        )}
      </div>

      <aside className="lg:sticky lg:top-24">
        <div className="border border-line">
          <div className="border-b border-line px-4 py-3">
            <span className="text-[0.56rem] font-semibold tracking-[0.26em] text-ink-soft uppercase">
              Controls
            </span>
          </div>

          <div className="space-y-5 p-4">
            <div>
              <span className="flex items-center gap-2 text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                <Timer className="size-3" strokeWidth={1.6} aria-hidden="true" />
                Self-timer
              </span>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {TIMER_OPTIONS.map((seconds) => (
                  <button
                    key={seconds}
                    type="button"
                    onClick={() => setTimerSeconds(seconds)}
                    disabled={busy}
                    aria-pressed={timerSeconds === seconds}
                    className={cn(
                      "border px-2 py-2 text-[0.6rem] font-semibold tracking-[0.16em] uppercase transition-colors disabled:opacity-40",
                      timerSeconds === seconds
                        ? "border-ink bg-ink text-paper"
                        : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                    )}
                  >
                    {seconds}s
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundEnabled}
              className="flex w-full items-center justify-between border border-line-strong px-3 py-2.5 text-[0.56rem] font-semibold tracking-[0.2em] uppercase transition-colors hover:border-ink"
            >
              Shutter sound
              {soundEnabled ? (
                <Volume2 className="size-3.5" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <VolumeX className="size-3.5" strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>

            {busy ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={cancel}
                className="w-full"
              >
                Cancel
              </Button>
            ) : complete ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={clearShots}
                className="w-full"
              >
                <RotateCcw aria-hidden="true" />
                Retake
              </Button>
            ) : (
              <Button
                type="button"
                size="md"
                onClick={() => void runSequence()}
                disabled={status !== "ready"}
                className="w-full"
              >
                <Camera aria-hidden="true" />
                {shots.length > 0 ? "Resume shooting" : "Start shooting"}
              </Button>
            )}

            <p className="text-xs leading-relaxed text-ink-soft">
              {total} shots, {timerSeconds}s apart. The strip is assembled and
              kept on this device.
            </p>
          </div>
        </div>

        {shots.length > 0 ? (
          <ul className="mt-4 grid grid-cols-4 gap-2" aria-label="Captured shots">
            {shots.map((shot, index) => (
              <li
                key={index}
                className="relative border border-line-strong bg-surface"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shot.url}
                  alt={`Shot ${index + 1}`}
                  className="aspect-[4/3] w-full object-cover"
                />
                <span className="absolute right-1 bottom-1 grid size-4 place-items-center bg-ink/75 text-[0.5rem] font-semibold text-paper">
                  {index + 1}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </aside>
    </div>
  );
}
