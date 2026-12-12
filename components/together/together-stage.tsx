"use client";

import { useEffect, useRef } from "react";
import {
  Camera,
  LayoutGrid,
  Maximize,
  Minimize,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { RoomParticipant } from "@/lib/together/protocol";
import type { CaptureView } from "@/lib/together/use-together-room";
import { cn } from "@/lib/utils";

type TogetherStageProps = {
  capacity: number;
  participants: RoomParticipant[];
  selfId: string | null;
  hostId: string | null;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  capture: CaptureView;
  zoom: number;
  onZoom: (zoom: number) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onFilters: () => void;
  onStyle: () => void;
  onCapture: () => void;
  isHost: boolean;
  canCapture: boolean;
};

function StageVideo({
  stream,
  mirrored,
  zoom,
}: {
  stream: MediaStream;
  mirrored: boolean;
  zoom: number;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream;
    const play = () => void video.play().catch(() => {});
    play();
    video.addEventListener("loadedmetadata", play);
    return () => {
      video.removeEventListener("loadedmetadata", play);
      video.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={mirrored}
      aria-label="Camera"
      className="size-full object-cover"
      style={{
        transform: `scale(${zoom}) scaleX(${mirrored ? -1 : 1})`,
        transformOrigin: "center",
      }}
    />
  );
}

/**
 * The Together camera: split-screen or 2×2 grid, capture rail, zoom and
 * capture controls. The reference layout keeps the camera primary and the
 * controls in the thumb zone.
 */
export function TogetherStage({
  capacity,
  participants,
  selfId,
  hostId,
  localStream,
  remoteStreams,
  capture,
  zoom,
  onZoom,
  soundEnabled,
  onToggleSound,
  fullscreen,
  onToggleFullscreen,
  onFilters,
  onStyle,
  onCapture,
  isHost,
  canCapture,
}: TogetherStageProps) {
  const connected = useRef(new Set<string>());
  for (const [id, stream] of Object.entries(remoteStreams)) {
    if (stream) connected.current.add(id);
  }

  const seats = Array.from(
    { length: Math.max(2, Math.min(4, capacity)) },
    (_, index) => participants[index] ?? null,
  );
  const columns = seats.length <= 2 ? "grid-cols-2" : "grid-cols-2 grid-rows-2";
  const capturing =
    capture.phase === "countdown" || capture.phase === "composing";
  const showProgress = capture.phase !== "idle" && capture.phase !== "waiting";
  const shotNumber = Math.min(
    Math.max(capture.shotIndex, 1),
    capture.shotCount,
  );
  const lastThumbs = capture.thumbs.slice(-3);
  const captureLabel =
    capture.phase === "countdown" || capture.phase === "composing"
      ? "Capturing…"
      : capture.phase === "waiting"
        ? "Waiting"
        : isHost
          ? "Capture"
          : "Host captures";

  return (
    <div className="pb-2">
      <div
        className={cn(
          "relative grid aspect-[4/3] w-full gap-[2px] overflow-hidden rounded-[22px] border border-white/10 bg-black lg:aspect-auto lg:h-[56dvh] lg:min-h-[360px]",
          columns,
        )}
      >
        {seats.map((participant, index) => {
          if (!participant) {
            return (
              <div
                key={`seat-${index}`}
                className="grid place-items-center bg-[#080807] text-center"
              >
                <span className="flex flex-col items-center gap-2 px-2 text-[0.55rem] font-semibold tracking-[0.18em] text-white/65 uppercase">
                  <Users className="size-5" aria-hidden="true" />
                  Open seat
                </span>
              </div>
            );
          }

          const isSelf = participant.id === selfId;
          const stream = isSelf
            ? localStream
            : (remoteStreams[participant.id] ?? null);
          const isHost = participant.id === hostId;
          const lost = !isSelf && !stream && connected.current.has(participant.id);

          return (
            <div key={participant.id} className="relative overflow-hidden bg-black">
              {stream ? (
                <StageVideo stream={stream} mirrored={isSelf} zoom={zoom} />
              ) : (
                <div className="grid size-full place-items-center bg-[#080807] text-center">
                  <span className="flex flex-col items-center gap-2 px-3">
                    <span
                      aria-hidden="true"
                      className="size-7 animate-pulse rounded-full border border-white/25 bg-white/10"
                    />
                    <span className="text-sm font-semibold text-white">
                      {isSelf
                        ? "Camera off"
                        : lost
                          ? "They disconnected"
                          : "Connecting…"}
                    </span>
                    <span className="text-[0.68rem] leading-relaxed text-white/65">
                      {isSelf
                        ? "Your cells will use a placeholder."
                        : lost
                          ? "Waiting to reconnect…"
                          : `Waiting for ${participant.name}`}
                    </span>
                  </span>
                </div>
              )}

              <span className="absolute bottom-2 left-2 max-w-[75%] truncate rounded-full bg-black/60 px-2.5 py-1 text-[0.52rem] font-semibold tracking-[0.14em] text-white uppercase backdrop-blur-sm">
                {participant.name}
                {isSelf ? " · you" : ""}
              </span>
              {isHost ? (
                <span className="absolute top-2 right-2 rounded-full bg-brand px-2 py-0.5 text-[0.48rem] font-semibold tracking-[0.14em] text-paper uppercase">
                  Host
                </span>
              ) : null}
            </div>
          );
        })}

        {showProgress ? (
          <span className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[0.66rem] font-semibold tracking-[0.14em] text-white tabular-nums backdrop-blur-sm">
            {shotNumber} / {capture.shotCount}
          </span>
        ) : null}

        {capture.countdown !== null ? (
          <div
            role="status"
            aria-live="assertive"
            aria-atomic="true"
            aria-label={`Countdown ${capture.countdown}`}
            className="absolute top-3 right-3 grid size-16 place-items-center rounded-full bg-white text-ink shadow-lift"
          >
            <span className="font-display text-3xl leading-none tabular-nums">
              {capture.countdown}
            </span>
          </div>
        ) : null}

        {lastThumbs.length > 0 ? (
          <div className="absolute top-24 right-3 flex flex-col gap-2">
            {lastThumbs.map((thumb, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${thumb.slice(-24)}-${index}`}
                src={thumb}
                alt=""
                className="h-12 w-16 rounded-md border border-white/20 object-cover shadow-lg"
              />
            ))}
          </div>
        ) : null}

        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-black/55 p-0.5 backdrop-blur-sm">
          {[0.5, 1, 2].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onZoom(value)}
              aria-pressed={zoom === value}
              className={cn(
                "min-h-8 rounded-full px-3 text-[0.62rem] font-semibold tabular-nums transition-colors",
                zoom === value
                  ? "bg-white text-ink"
                  : "text-white/70 hover:text-white",
              )}
            >
              {value}×
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-start justify-center gap-8">
        <button
          type="button"
          onClick={onFilters}
          className="flex flex-col items-center gap-1.5 text-ink active:scale-95"
        >
          <span className="grid size-12 place-items-center rounded-full border border-line-strong bg-paper shadow-sm">
            <SlidersHorizontal className="size-4" aria-hidden="true" />
          </span>
          <span className="text-[0.58rem] font-semibold tracking-[0.12em] text-ink-soft uppercase">
            Filters
          </span>
        </button>
        <button
          type="button"
          onClick={onStyle}
          className="flex flex-col items-center gap-1.5 text-ink active:scale-95"
        >
          <span className="grid size-12 place-items-center rounded-full border border-line-strong bg-paper shadow-sm">
            <LayoutGrid className="size-4" aria-hidden="true" />
          </span>
          <span className="text-[0.58rem] font-semibold tracking-[0.12em] text-ink-soft uppercase">
            Style
          </span>
        </button>
      </div>

      <div className="mt-3 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? "Mute shutter" : "Unmute shutter"}
          className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line-strong bg-paper text-ink active:scale-95"
        >
          {soundEnabled ? (
            <Volume2 className="size-4" aria-hidden="true" />
          ) : (
            <VolumeX className="size-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onCapture}
          disabled={!canCapture}
          className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-[0.68rem] font-semibold tracking-[0.16em] text-paper uppercase transition-colors active:scale-[0.98] disabled:opacity-45"
        >
          <Camera className="size-4" aria-hidden="true" />
          <span className="truncate">{captureLabel}</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={fullscreen ? "Exit full screen" : "Enter full screen"}
          className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line-strong bg-paper text-ink active:scale-95"
        >
          {fullscreen ? (
            <Minimize className="size-4" aria-hidden="true" />
          ) : (
            <Maximize className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {capturing ? (
        <p className="mt-2 text-center text-[0.55rem] font-semibold tracking-[0.16em] text-ink-soft uppercase">
          {isHost ? "Capturing everyone on the same tick" : "The host started the capture"}
        </p>
      ) : null}
    </div>
  );
}
