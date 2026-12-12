"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  Heart,
  LayoutGrid,
  Loader2,
  LogOut,
  Printer,
  RotateCcw,
  Share2,
  Users,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/together/bottom-sheet";
import { TogetherStage } from "@/components/together/together-stage";
import { FramePicker } from "@/components/booths/frame-picker";
import { LayoutCards } from "@/components/booths/layout-cards";
import { FILTERS } from "@/lib/filters/types";
import { useBoothStore } from "@/lib/strip/booth-store";
import { framesForLayout, getFrame } from "@/lib/strip/frames";
import { LAYOUTS, getLayout } from "@/lib/strip/layouts";
import type { SoloLayoutId } from "@/lib/strip/types";
import { frameIsNarrow, layoutFits } from "@/lib/together/fit";
import {
  useTogetherRoom,
  type TogetherExportFormat,
} from "@/lib/together/use-together-room";
import { cn } from "@/lib/utils";

type LobbyProps = { code: string };

export function Lobby({ code }: LobbyProps) {
  const router = useRouter();
  const room = useTogetherRoom(code);
  const {
    status,
    error,
    selfId,
    hostId,
    capacity,
    participants,
    localStream,
    remoteStreams,
    ready,
    roundTripMs,
    capture,
    settings,
    settingsError,
    suggestions,
    localFilter,
    zoom,
    settingsLocked,
    toggleReady,
    retryCamera,
    startCapture,
    retakeCapture,
    updateSettings,
    suggestFrame,
    setLocalFilter,
    setZoom,
    exportStrip,
  } = room;

  const soundEnabled = useBoothStore((state) => state.soundEnabled);
  const toggleSound = useBoothStore((state) => state.toggleSound);

  const [link, setLink] = useState(`/r/${code}`);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<TogetherExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const linkRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    const active =
      capture.phase === "countdown" || capture.phase === "composing";
    let wakeLock: { release: () => Promise<void> } | null = null;

    if (active) {
      const nav = navigator as Navigator & {
        wakeLock?: {
          request: (type: "screen") => Promise<{ release: () => Promise<void> }>;
        };
      };
      void (async () => {
        try {
          wakeLock = (await nav.wakeLock?.request("screen")) ?? null;
        } catch {
          // Wake Lock is optional.
        }
        try {
          const orientation = screen.orientation as ScreenOrientation & {
            lock?: (value: "portrait") => Promise<void>;
          };
          await orientation.lock?.("portrait");
        } catch {
          // Orientation locking is optional.
        }
      })();
    }

    return () => {
      void wakeLock?.release().catch(() => {});
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          unlock?: () => void;
        };
        orientation.unlock?.();
      } catch {
        // Ignore.
      }
    };
  }, [capture.phase]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked outside a gesture.
    }
  };

  const handleCapture = () => {
    if (!isHost || status !== "joined" || capture.phase !== "idle") return;
    void document.documentElement.requestFullscreen?.().catch(() => {});
    startCapture();
  };

  useEffect(() => {
    setLink(`${window.location.origin}/r/${code}`);
  }, [code]);

  const copyLink = async () => {
    const value = link.startsWith("/") ? `${window.location.origin}${link}` : link;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_200);
    } catch {
      linkRef.current?.select();
    }
  };

  const leave = () => router.push("/booths");

  const kind = capacity <= 2 ? "Duo booth" : "Squad booth";
  const isHost = selfId !== null && hostId === selfId;
  const host = participants.find((entry) => entry.id === hostId);
  const readyCount = participants.filter((entry) => entry.ready).length;
  const live = status === "joined" || status === "opening-camera";
  const skewOverBudget =
    capture.skewMs !== null && capture.skewMs > 150;
  const showCapturePanel =
    capture.phase === "complete" ||
    capture.phase === "waiting" ||
    capture.phase === "composing" ||
    Boolean(capture.error);
  const showAside =
    capture.phase === "idle" ||
    capture.phase === "waiting" ||
    capture.phase === "complete";

  const selectedFrame = getFrame(settings.frameId);
  const selectedLayout = getLayout(settings.layoutId);
  const layoutFrames = framesForLayout(settings.layoutId);
  const shotsOptions = Array.from(
    new Set(layoutFrames.map((frame) => frame.shots)),
  ).sort((a, b) => a - b);
  const actualCount = Math.max(1, participants.length);
  const availableLayouts = LAYOUTS.filter((layout) =>
    layoutFits(layout.id as SoloLayoutId, capacity, settings.composition),
  );
  const splitNarrow =
    settings.composition === "split" &&
    actualCount === 2 &&
    selectedFrame !== null &&
    frameIsNarrow(selectedFrame, actualCount, "split", settings.shotsCount);
  const rotateMissesSomeone =
    settings.composition === "rotate" && settings.shotsCount < actualCount;
  const rotateAvailable =
    capacity > 2 &&
    shotsOptions.some((option) => option >= actualCount);

  const suggestedNames = (frameId: string) =>
    Object.entries(suggestions)
      .filter(([, suggested]) => suggested === frameId)
      .map(
        ([participantId]) =>
          participants.find((entry) => entry.id === participantId)?.name ??
          "A guest",
      );

  const canEdit = isHost && !settingsLocked;

  const changeLayout = (layoutId: SoloLayoutId) => {
    if (!canEdit) return;
    const frames = framesForLayout(layoutId);
    if (frames.length === 0) return;
    const frame =
      frames.find((entry) => entry.shots === settings.shotsCount) ?? frames[0]!;
    updateSettings({
      layoutId,
      frameId: frame.id,
      shotsCount: frame.shots,
    });
  };

  const changeShots = (count: number) => {
    if (!canEdit) return;
    const frame = layoutFrames.find((entry) => entry.shots === count);
    if (!frame) return;
    updateSettings({ shotsCount: count, frameId: frame.id });
  };

  const changeFrame = (frameId: string) => {
    if (!canEdit) return;
    const frame = getFrame(frameId);
    if (!frame) return;
    updateSettings({ frameId, shotsCount: frame.shots });
  };

  const changeComposition = (next: "split" | "rotate") => {
    if (!canEdit) return;
    if (next === "split") {
      updateSettings({ composition: "split" });
      return;
    }
    const nextShots = shotsOptions.find((option) => option >= actualCount);
    const frame = layoutFrames.find((entry) => entry.shots === nextShots);
    if (!nextShots || !frame) return;
    updateSettings({
      composition: "rotate",
      shotsCount: nextShots,
      frameId: frame.id,
    });
  };

  const runExport = async (format: TogetherExportFormat) => {
    setExportError(null);
    setExporting(format);
    try {
      await exportStrip(format);
    } catch (caught) {
      setExportError(
        caught instanceof Error ? caught.message : "Could not export the strip.",
      );
    } finally {
      setExporting(null);
    }
  };

  const subtitle =
    status === "joined"
      ? `${participants.length} of ${capacity} here · ${readyCount} ready`
      : status === "opening-camera"
        ? "Waiting for your camera…"
        : status === "joining" || status === "connecting"
          ? "Joining the room…"
          : status === "reconnecting"
            ? "Connection lost — reconnecting…"
            : status === "full"
              ? "Every seat is taken"
              : status === "not-found"
                ? "This room is no longer available"
                : "The booth did not start";

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-10">
      <header className="flex items-center justify-between gap-3 pb-3">
        <div className="min-w-0">
          <p className="text-[0.54rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
            {kind} · room {code.toUpperCase()}
          </p>
          <p
            aria-live="polite"
            className="mt-1 truncate text-sm text-ink-soft"
          >
            {subtitle}
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={leave}
          className="shrink-0 px-3"
        >
          <LogOut aria-hidden="true" />
          Leave
        </Button>
      </header>

      {status === "full" ? (
        <RoomNotice
          title="This room is full"
          body={`This booth holds up to ${capacity} people and every seat is taken. Ask the host for a new link, or start your own room.`}
        />
      ) : status === "not-found" ? (
        <RoomNotice
          title="This room has expired"
          body="The link may be more than an hour old, or the code is wrong. Ask the host to create a fresh room."
        />
      ) : status === "error" ? (
        <div
          role="alert"
          className="mx-auto mt-8 max-w-xl border border-brand bg-brand-soft p-6 text-center"
        >
          <h2 className="font-display text-xl uppercase tracking-[0.06em] text-brand">
            The booth could not start
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-brand">{error}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={retryCamera}>
              Try again
            </Button>
            <Button asChild variant="secondary">
              <Link href="/together">Start a new room</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "mt-4 grid gap-6",
            showAside &&
              "lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start",
          )}
        >
          <div className="min-w-0">
            {status === "reconnecting" ? (
              <div
                role="status"
                className="mb-4 flex items-center gap-2 border border-brand bg-brand-soft px-4 py-3 text-[0.58rem] font-semibold tracking-[0.18em] text-brand uppercase"
              >
                <WifiOff className="size-3.5" aria-hidden="true" />
                Connection lost. Reconnecting…
              </div>
            ) : !live ? (
              <div
                role="status"
                className="mb-4 flex items-center gap-2 border border-line-strong bg-surface px-4 py-3 text-[0.58rem] font-semibold tracking-[0.18em] text-ink-soft uppercase"
              >
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Joining the room…
              </div>
            ) : null}

            {status === "joined" && !localStream ? (
              <div
                role="status"
                className="mb-4 border border-line-strong bg-surface px-4 py-3 text-xs leading-relaxed text-ink-soft"
              >
                <p>
                  <strong className="font-semibold text-ink">Camera off.</strong>{" "}
                  You can still see everyone, and your cells will use a
                  placeholder avatar.{" "}
                  <button
                    type="button"
                    onClick={retryCamera}
                    className="underline decoration-line-strong underline-offset-4 hover:text-ink"
                  >
                    Try camera again
                  </button>
                </p>
                {error ? (
                  <p className="mt-1 text-[0.68rem] text-ink-soft/90">{error}</p>
                ) : null}
              </div>
            ) : null}

            {capture.phase !== "complete" ? (
              <TogetherStage
                capacity={capacity}
                participants={participants}
                selfId={selfId}
                hostId={hostId}
                localStream={localStream}
                remoteStreams={remoteStreams}
                capture={capture}
                zoom={zoom}
                onZoom={setZoom}
                soundEnabled={soundEnabled}
                onToggleSound={toggleSound}
                fullscreen={fullscreen}
                onToggleFullscreen={() => void toggleFullscreen()}
                onFilters={() => setFiltersOpen(true)}
                onStyle={() => setStyleOpen(true)}
                onCapture={handleCapture}
                isHost={isHost}
                canCapture={
                  isHost && status === "joined" && capture.phase === "idle"
                }
              />
            ) : null}

            <BottomSheet
              open={styleOpen}
              onClose={() => setStyleOpen(false)}
              title="Choose your strip"
            >
              <div className="space-y-6 pb-2">
                <p className="text-[0.54rem] font-semibold tracking-[0.16em] text-ink-soft uppercase">
                  {isHost
                    ? settingsLocked
                      ? "Locked for this round"
                      : "Host controls"
                    : settingsLocked
                      ? "Locked for this round"
                      : "Host is choosing…"}
                </p>
                {settingsError ? (
                  <p
                    role="alert"
                    className="border border-brand bg-brand-soft px-3 py-2 text-xs text-brand"
                  >
                    {settingsError}
                  </p>
                ) : null}

                <div>
                  <p className="mb-3 text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                    Layout
                  </p>
                  <LayoutCards
                    layouts={availableLayouts}
                    selected={settings.layoutId}
                    onSelect={canEdit ? changeLayout : undefined}
                    disabled={!canEdit}
                    name="together-layout"
                    legend="Choose a strip layout"
                  />
                  {!availableLayouts.some(
                    (layout) => layout.id === settings.layoutId,
                  ) ? (
                    <p
                      role="status"
                      className="mt-3 border border-brand bg-brand-soft px-3 py-2 text-xs leading-relaxed text-brand"
                    >
                      This layout is a tight fit for {capacity} cameras. Pick
                      another layout.
                    </p>
                  ) : null}
                  {splitNarrow ? (
                    <p
                      role="status"
                      className="mt-3 border border-brand bg-brand-soft px-3 py-2 text-xs leading-relaxed text-brand"
                    >
                      Splitting these slots between two people makes very narrow
                      photos. Try a wider layout or another frame.
                    </p>
                  ) : null}
                </div>

                <div>
                  <p className="mb-3 text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                    Frame
                  </p>
                  <FramePicker
                    frames={layoutFrames}
                    selectedFrameId={settings.frameId}
                    onSelect={canEdit ? changeFrame : undefined}
                    disableSelection={!canEdit}
                    onSuggest={isHost ? undefined : suggestFrame}
                    suggestedNames={suggestedNames}
                    name="together-frame"
                    sizes="120px"
                    emptyLabel="This layout has no frames."
                  />
                  {!isHost ? (
                    <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                      Suggest a frame you like — the host makes the call.
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <div>
                    <p className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                      Shots
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {shotsOptions.map((count) => {
                        const disabled =
                          !canEdit ||
                          (settings.composition === "rotate" &&
                            count < actualCount);
                        return (
                          <button
                            key={count}
                            type="button"
                            onClick={() => changeShots(count)}
                            disabled={disabled}
                            aria-pressed={settings.shotsCount === count}
                            className={cn(
                              "min-w-9 border px-2.5 py-2 text-[0.6rem] font-semibold tracking-[0.14em] uppercase transition-colors disabled:opacity-40",
                              settings.shotsCount === count
                                ? "border-ink bg-ink text-paper"
                                : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                            )}
                          >
                            {count}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                      Countdown
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[3, 5, 10].map((seconds) => (
                        <button
                          key={seconds}
                          type="button"
                          onClick={() =>
                            canEdit && updateSettings({ countdownSec: seconds })
                          }
                          disabled={!canEdit}
                          aria-pressed={settings.countdownSec === seconds}
                          className={cn(
                            "min-w-11 border px-2.5 py-2 text-[0.6rem] font-semibold tracking-[0.14em] uppercase transition-colors disabled:opacity-40",
                            settings.countdownSec === seconds
                              ? "border-ink bg-ink text-paper"
                              : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                          )}
                        >
                          {seconds}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                      Composition
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => changeComposition("split")}
                        disabled={!canEdit}
                        aria-pressed={settings.composition === "split"}
                        className={cn(
                          "border px-2.5 py-2 text-[0.6rem] font-semibold tracking-[0.14em] uppercase transition-colors disabled:opacity-40",
                          settings.composition === "split"
                            ? "border-ink bg-ink text-paper"
                            : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                        )}
                      >
                        Split
                      </button>
                      <button
                        type="button"
                        onClick={() => changeComposition("rotate")}
                        disabled={!canEdit || !rotateAvailable}
                        aria-pressed={settings.composition === "rotate"}
                        title={
                          capacity <= 2
                            ? "Rotate is a Squad option"
                            : !rotateAvailable
                              ? "Not enough shots to show everyone"
                              : undefined
                        }
                        className={cn(
                          "border px-2.5 py-2 text-[0.6rem] font-semibold tracking-[0.14em] uppercase transition-colors disabled:opacity-40",
                          settings.composition === "rotate"
                            ? "border-ink bg-ink text-paper"
                            : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                        )}
                      >
                        Rotate
                      </button>
                    </div>
                  </div>
                </div>

                {rotateMissesSomeone ? (
                  <p
                    role="status"
                    className="border border-brand bg-brand-soft px-3 py-2 text-xs leading-relaxed text-brand"
                  >
                    Rotate with {settings.shotsCount} shots won&apos;t show all{" "}
                    {actualCount} people. Choose at least {actualCount} shots.
                  </p>
                ) : null}
              </div>
            </BottomSheet>

            {showCapturePanel ? (
            <div className="mt-6 border border-line">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <span className="text-[0.56rem] font-semibold tracking-[0.26em] text-ink-soft uppercase">
                  {capture.phase === "complete" ? "Result" : "Capture"}
                </span>
                <span className="text-right text-[0.54rem] font-semibold tracking-[0.16em] text-ink-soft uppercase">
                  {selectedLayout?.name ?? "Strip"} ·{" "}
                  {selectedFrame?.name ?? "No frame"} · {settings.shotsCount}{" "}
                  shots · {settings.composition}
                </span>
              </div>

              <div className="p-4">
                {capture.error ? (
                  <p role="alert" className="mb-3 text-sm text-brand">
                    {capture.error}
                  </p>
                ) : null}

                {capture.phase === "waiting" ? (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="max-w-[52ch] text-sm leading-relaxed text-ink-soft">
                      You joined after this capture started, so this strip
                      doesn&apos;t include you. Ask the host to retake.
                    </p>
                    {isHost ? (
                      <Button type="button" onClick={retakeCapture}>
                        <RotateCcw aria-hidden="true" />
                        Retake with everyone
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {capture.phase === "composing" ? (
                  <div role="status" aria-live="polite" className="py-2">
                    <div
                      aria-hidden="true"
                      className="h-3 w-44 animate-pulse rounded-full bg-line"
                    />
                    <span className="sr-only">Composing the combined strip…</span>
                  </div>
                ) : null}

                {capture.phase === "complete" ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-display text-2xl leading-tight font-medium tracking-[0.02em]">
                        Picture perfect!{" "}
                        <Heart
                          className="inline size-4 fill-brand text-brand"
                          aria-hidden="true"
                        />
                      </h2>
                      <span className="text-[0.54rem] font-semibold tracking-[0.16em] text-ink-soft uppercase">
                        {selectedFrame?.name ?? "Your strip"}
                      </span>
                    </div>
                    <div className="flex items-start gap-4">
                      {capture.stripUrl ? (
                        <div className="flex w-[42%] shrink-0 justify-center border border-line-strong bg-paper p-1.5 shadow-strip">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={capture.stripUrl}
                            alt="Combined booth strip"
                            className="block max-h-[40dvh] w-full object-contain"
                          />
                        </div>
                      ) : null}

                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-col gap-1 text-[0.54rem] font-semibold tracking-[0.16em] uppercase">
                          <span
                            className={cn(
                              "tabular-nums",
                              skewOverBudget ? "text-brand" : "text-ink-soft",
                            )}
                          >
                            Capture skew{" "}
                            <strong className="text-ink">
                              {capture.skewMs ?? 0} ms
                            </strong>
                            {skewOverBudget ? " · over 150 ms" : ""}
                          </span>
                          <span className="text-ink-soft">
                            {capture.failures === 0
                              ? "All frames arrived"
                              : `${capture.failures} frame${
                                  capture.failures === 1 ? "" : "s"
                                } missing`}
                          </span>
                          <span className="text-ink-soft">
                            {capture.shotCount} shots ·{" "}
                            {capture.included
                              ? "you're in it"
                              : "you're not in this one"}
                          </span>
                        </div>

                    {capture.failures > 0 || capture.missingSelf ? (
                      <p
                        role="alert"
                        className="border border-brand bg-brand-soft px-3 py-2 text-xs leading-relaxed text-brand"
                      >
                        {capture.missingSelf
                          ? "Your camera was off, so your cells use a placeholder."
                          : "Some frames never arrived, so placeholders were used."}{" "}
                        Retake to try again.
                      </p>
                    ) : null}

                    <div>
                      <p className="text-[0.54rem] font-semibold tracking-[0.18em] text-ink-soft uppercase">
                        Your filter for the next take
                      </p>
                      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                        {FILTERS.map((filter) => (
                          <button
                            key={filter.id}
                            type="button"
                            onClick={() => setLocalFilter(filter.id)}
                            aria-pressed={localFilter === filter.id}
                            className={cn(
                              "shrink-0 rounded-full border px-3 py-1.5 text-[0.54rem] font-semibold tracking-[0.1em] uppercase transition-colors",
                              localFilter === filter.id
                                ? "border-ink bg-ink text-paper"
                                : "border-line-strong text-ink-soft",
                            )}
                          >
                            {filter.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: "png", label: "PNG", icon: Download },
                          { id: "jpg", label: "JPG", icon: Download },
                          { id: "print", label: "Print", icon: Printer },
                          { id: "share", label: "Share", icon: Share2 },
                        ] as const
                      ).map((action) => {
                        const Icon = action.icon;
                        return (
                          <Button
                            key={action.id}
                            type="button"
                            variant={
                              action.id === "share" ? "primary" : "secondary"
                            }
                            className={
                              action.id === "share"
                                ? "border-brand bg-brand text-paper hover:bg-brand"
                                : undefined
                            }
                            onClick={() => void runExport(action.id)}
                            disabled={exporting !== null}
                          >
                            {exporting === action.id ? (
                              <Loader2
                                className="animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Icon aria-hidden="true" />
                            )}
                            {action.label}
                          </Button>
                        );
                      })}
                      {isHost ? (
                        <>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setStyleOpen(true)}
                          >
                            <LayoutGrid aria-hidden="true" />
                            Style
                          </Button>
                          <Button type="button" onClick={retakeCapture}>
                            <RotateCcw aria-hidden="true" />
                            Retake
                          </Button>
                        </>
                      ) : (
                        <span className="text-[0.56rem] font-semibold tracking-[0.18em] text-ink-soft uppercase">
                          Ask the host to retake
                        </span>
                      )}
                    </div>

                    {exportError ? (
                      <p role="alert" className="text-sm text-brand">
                        {exportError}
                      </p>
                    ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
            ) : null}
          </div>

          {showAside ? (
          <aside className="space-y-4 lg:sticky lg:top-20">
            <div className="border border-line p-4">
              <p className="eyebrow">Private link</p>
              <div className="mt-2 flex gap-2">
                <input
                  ref={linkRef}
                  readOnly
                  value={link}
                  aria-label="Room link"
                  onFocus={(event) => event.currentTarget.select()}
                  className="h-11 min-w-0 flex-1 border border-line-strong bg-surface px-3 font-mono text-[0.7rem] text-ink outline-none focus:border-ink"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void copyLink()}
                  aria-label="Copy room link"
                  className="shrink-0 px-4"
                >
                  {copied ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Copy aria-hidden="true" />
                  )}
                </Button>
              </div>
              <p aria-live="polite" className="mt-2 text-xs text-ink-soft">
                {copied
                  ? "Link copied — send it to your people."
                  : "Anyone with this link can take an open seat."}
              </p>
            </div>

            <div className="border border-line p-4">
              <p className="eyebrow">Room</p>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-soft">Participants</dt>
                  <dd className="font-semibold tabular-nums text-ink">
                    {participants.length} / {capacity}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-soft">Host</dt>
                  <dd className="font-semibold text-ink">
                    {host ? `${host.name}${host.id === selfId ? " (you)" : ""}` : "—"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-soft">Server clock</dt>
                  <dd className="font-semibold tabular-nums text-ink">
                    {roundTripMs > 0 ? `±${Math.round(roundTripMs / 2)} ms` : "syncing…"}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={toggleReady}
                aria-pressed={ready}
                disabled={!live && status !== "reconnecting"}
                className={cn(
                  "mt-4 flex min-h-11 w-full items-center justify-between border px-3 text-[0.56rem] font-semibold tracking-[0.16em] uppercase transition-colors disabled:opacity-40",
                  ready
                    ? "border-ink bg-ink text-paper"
                    : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                )}
              >
                {ready ? "Ready" : "I'm ready"}
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-ink-soft">
              Video travels browser-to-browser. The server only swaps connection
              details and time — it never receives your camera, photos, or
              recordings. Rooms expire an hour after the last person leaves.
            </p>
          </aside>
          ) : null}
        </div>
      )}

      <BottomSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Your filter"
      >
        <div className="grid grid-cols-2 gap-2 pb-3">
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => {
                setLocalFilter(filter.id);
                setFiltersOpen(false);
              }}
              disabled={
                capture.phase === "countdown" ||
                capture.phase === "composing"
              }
              aria-pressed={localFilter === filter.id}
              className={cn(
                "min-h-12 rounded-xl border px-3 text-[0.6rem] font-semibold tracking-[0.12em] uppercase transition-colors disabled:opacity-40",
                localFilter === filter.id
                  ? "border-ink bg-ink text-paper"
                  : "border-line-strong text-ink-soft",
              )}
            >
              {filter.name}
            </button>
          ))}
        </div>
        <p className="pb-3 text-xs leading-relaxed text-ink-soft">
          Applied to your camera frames before they are shared. This choice is
          yours alone and never synced to the room.
        </p>
      </BottomSheet>
    </section>
  );
}

function RoomNotice({ title, body }: { title: string; body: string }) {
  return (
    <div
      role="alert"
      className="mx-auto mt-8 max-w-xl border border-brand bg-brand-soft p-6 text-center"
    >
      <Users className="mx-auto size-6 text-brand" aria-hidden="true" />
      <h2 className="mt-3 font-display text-xl uppercase tracking-[0.06em] text-brand">
        {title}
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-brand">{body}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/together">Start a room</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/booths">Solo booth</Link>
        </Button>
      </div>
    </div>
  );
}

