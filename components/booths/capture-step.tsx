"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CameraRecovery } from "@/components/booths/camera-recovery";
import { CameraStage, useResumeVideo } from "@/components/booths/camera-stage";
import { captureFrame } from "@/lib/camera/crop";
import { releaseShot, releaseShots } from "@/lib/camera/shots";
import { primeShutter, playShutter } from "@/lib/camera/shutter";
import { useCamera } from "@/lib/camera/use-camera";
import { track } from "@/lib/analytics";
import { useBoothStore } from "@/lib/strip/booth-store";
import { getFrame } from "@/lib/strip/frames";
import type { CapturedShot, TimerSeconds } from "@/lib/camera/types";
import { cn } from "@/lib/utils";

const TIMER_OPTIONS: TimerSeconds[] = [3, 5, 10];
/** Breathing room between shots, so people can reset their pose. */
const PAUSE_BETWEEN_MS = 1000;
/** How often a running countdown checks whether it has been paused. */
const PAUSE_POLL_MS = 50;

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
  const retakeIndex = useBoothStore((s) => s.retakeIndex);
  const cancelRetake = useBoothStore((s) => s.cancelRetake);

  const frame = getFrame(frameId);
  const total = frame?.shots ?? 4;
  const retaking = retakeIndex !== null;

  const { status, error, devices, deviceId, orientation, videoRef, start, selectDevice } =
    useCamera();
  useResumeVideo(videoRef, status === "ready");

  const [phase, setPhase] = useState<Phase>("idle");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flaring, setFlaring] = useState(false);
  const [paused, setPaused] = useState(false);

  // Bumped on cancel/unmount so in-flight async loops stop cleanly.
  const runIdRef = useRef(0);
  // Synchronous guard: `phase` only updates on the next render, so a second
  // click in the same tick could otherwise start a duplicate sequence.
  const runningRef = useRef(false);
  // Read from inside countdown ticks; React state would lag behind the click.
  const pausedRef = useRef(false);
  const timersRef = useRef<Set<number>>(new Set());
  // Lets cancel/unmount settle any countdown promise that is still waiting.
  const waitersRef = useRef<Set<(alive: boolean) => void>>(new Set());

  // Ask for the camera once the step is on screen.
  useEffect(() => {
    void start();
    // Only on first mount; switching devices goes through selectDevice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const schedule = (fn: () => void, delay: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, delay);
    timersRef.current.add(id);
  };

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current.clear();
  };

  const abortWaits = () => {
    const resolvers = [...waitersRef.current];
    waitersRef.current.clear();
    for (const resolve of resolvers) resolve(false);
  };

  // Never leave a countdown running when the step unmounts.
  useEffect(() => {
    const timers = timersRef.current;
    const waiters = waitersRef.current;
    return () => {
      runIdRef.current += 1;
      runningRef.current = false;
      pausedRef.current = false;
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      for (const resolve of waiters) resolve(false);
      waiters.clear();
    };
  }, []);

  /**
   * Wait for `ms` of *unpaused* time.
   *
   * Ticks rather than sleeping in one go, so pausing freezes the countdown at
   * the number on screen instead of letting it run on underneath.
   */
  const wait = (ms: number, runId: number) =>
    new Promise<boolean>((resolve) => {
      let remaining = ms;
      let last = performance.now();
      let settled = false;

      const finish = (alive: boolean) => {
        if (settled) return;
        settled = true;
        waitersRef.current.delete(finish);
        resolve(alive);
      };

      waitersRef.current.add(finish);

      const tick = () => {
        if (settled) return;
        if (runIdRef.current !== runId) {
          finish(false);
          return;
        }

        const now = performance.now();
        if (pausedRef.current) {
          // Time spent paused doesn't count against the countdown.
          last = now;
        } else {
          remaining -= now - last;
          last = now;
        }

        if (!pausedRef.current && remaining <= 0) {
          finish(true);
          return;
        }

        schedule(tick, PAUSE_POLL_MS);
      };

      schedule(tick, Math.min(ms, PAUSE_POLL_MS));
    });

  const flash = () => {
    setFlaring(true);
    schedule(() => setFlaring(false), 420);
  };

  /**
   * Take every remaining shot in one countdown sequence.
   *
   * Resuming picks up where the last sequence stopped, so a refresh of the page
   * (or a later revisit) only asks for the shots that are still missing. In
   * retake mode it shoots exactly one frame into the slot being replaced, then
   * returns to review.
   */
  const runSequence = async () => {
    if (runningRef.current) return;
    const video = videoRef.current;
    if (!video) return;

    // Read the freshest values: a sequence can be resumed many renders after
    // the button that started it was rendered.
    const snapshot = useBoothStore.getState();
    const retake = snapshot.retakeIndex;
    const startAt =
      retake !== null ? retake : Math.min(snapshot.shots.length, total);
    const stopAt = retake !== null ? startAt + 1 : total;
    if (startAt >= stopAt) return;

    if (snapshot.shots.length === 0 && retake === null) {
      track("booth_started", {
        layout: frame?.layout ?? "unknown",
        shots: total,
      });
    }

    primeShutter();

    const runId = runIdRef.current + 1;
    runIdRef.current = runId;
    runningRef.current = true;
    pausedRef.current = false;
    setPaused(false);
    setPhase("counting");

    try {
      for (let shot = startAt; shot < stopAt; shot += 1) {
        for (let n = timerSeconds; n >= 1; n -= 1) {
          if (runIdRef.current !== runId) return;
          setCountdown(n);
          const alive = await wait(1000, runId);
          if (!alive) return;
        }

        if (runIdRef.current !== runId) return;
        setCountdown(null);
        flash();
        if (useBoothStore.getState().soundEnabled) playShutter();

        let next: CapturedShot;
        try {
          next = captureFrame(video, orientation);
        } catch {
          setPhase("idle");
          return;
        }

        // Grab the slot being replaced before the store swaps it out, so its
        // full-resolution bitmap can be freed right away.
        const replaced =
          retake !== null ? useBoothStore.getState().shots[retake] : undefined;
        addShot(next);
        track("shot_taken", {
          shot: shot + 1,
          total,
          layout: frame?.layout ?? "unknown",
        });
        if (replaced) releaseShot(replaced);

        if (shot < stopAt - 1) {
          setPhase("between");
          const alive = await wait(PAUSE_BETWEEN_MS, runId);
          if (!alive) return;
          setPhase("counting");
        }
      }

      setPhase("done");
    } finally {
      if (runIdRef.current === runId) {
        runningRef.current = false;
        pausedRef.current = false;
        setPaused(false);
        setCountdown(null);
      }
    }
  };

  const togglePause = () => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
  };

  const cancel = () => {
    runIdRef.current += 1;
    runningRef.current = false;
    pausedRef.current = false;
    setPaused(false);
    clearTimers();
    abortWaits();
    setCountdown(null);
    setFlaring(false);
    setPhase("idle");
  };

  // Free every canvas before dropping the strip, otherwise retaking over and
  // over accumulates full-resolution bitmaps for the life of the page.
  const retakeAll = () => {
    releaseShots(useBoothStore.getState().shots);
    clearShots();
  };

  const busy = phase === "counting" || phase === "between";
  const complete = shots.length >= total;
  const caption = paused
    ? "Paused"
    : retaking
      ? busy
        ? `Retaking shot ${(retakeIndex ?? 0) + 1}`
        : `Retake shot ${(retakeIndex ?? 0) + 1} of ${total}`
      : busy || complete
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
              orientation={orientation}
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
                    disabled={busy}
                    aria-pressed={device.id === deviceId}
                    className={cn(
                      "border px-3 py-1.5 text-[0.56rem] font-semibold tracking-[0.18em] uppercase transition-colors disabled:opacity-40",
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
                const target = retaking && index === retakeIndex;
                const filled = index < shots.length && !target;
                const active =
                  target || (busy && !retaking && index === shots.length);
                return (
                  <span
                    key={index}
                    aria-hidden="true"
                    className={cn(
                      "size-2.5 rounded-full border transition-colors",
                      target
                        ? "border-brand bg-brand"
                        : filled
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

            <div className="space-y-2">
              {complete && !retaking ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={retakeAll}
                  disabled={busy}
                  className="w-full"
                >
                  <RotateCcw aria-hidden="true" />
                  Retake all
                </Button>
              ) : (
                <Button
                  type="button"
                  size="md"
                  onClick={() => void runSequence()}
                  disabled={status !== "ready" || busy}
                  className="w-full"
                >
                  <Camera aria-hidden="true" />
                  {busy
                    ? "Shooting…"
                    : retaking
                      ? "Shoot this shot"
                      : shots.length > 0
                        ? "Resume shooting"
                        : "Start shooting"}
                </Button>
              )}

              {busy ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={togglePause}
                    aria-pressed={paused}
                    className="w-full"
                  >
                    {paused ? (
                      <Play aria-hidden="true" />
                    ) : (
                      <Pause aria-hidden="true" />
                    )}
                    {paused ? "Resume" : "Pause"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={cancel}
                    className="w-full"
                  >
                    Cancel
                  </Button>
                </div>
              ) : retaking ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  onClick={cancelRetake}
                  className="w-full"
                >
                  Back to review
                </Button>
              ) : null}
            </div>

            <p
              role="status"
              aria-live="polite"
              className="sr-only"
            >
              {paused ? "Paused" : busy ? caption : ""}
            </p>

            <p className="text-xs leading-relaxed text-ink-soft">
              {retaking
                ? "One shot, then straight back to review."
                : `${total} shots, ${timerSeconds}s apart. The strip is assembled and kept on this device.`}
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
