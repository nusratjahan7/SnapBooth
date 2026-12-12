"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Crown,
  Download,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Users,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { togetherLayoutForCapacity } from "@/lib/strip/layouts";
import { useTogetherRoom } from "@/lib/together/use-together-room";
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
    toggleReady,
    retryCamera,
    startCapture,
    retakeCapture,
  } = room;

  const [link, setLink] = useState(`/r/${code}`);
  const [copied, setCopied] = useState(false);
  const linkRef = useRef<HTMLInputElement | null>(null);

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
  const layout = togetherLayoutForCapacity(capacity);
  const isHost = selfId !== null && hostId === selfId;
  const host = participants.find((entry) => entry.id === hostId);
  const readyCount = participants.filter((entry) => entry.ready).length;
  const openSeats = Math.max(0, capacity - participants.length);
  const live = status === "joined" || status === "opening-camera";
  const skewOverBudget =
    capture.skewMs !== null && capture.skewMs > 150;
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
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="eyebrow">
            {kind} · room {code.toUpperCase()}
          </p>
          <h1 className="mt-3 text-[clamp(1.7rem,4.2vw,2.6rem)] leading-[1.1] font-medium uppercase tracking-[0.12em]">
            Booth{" "}
            <span className="accent-word text-[1.3em] tracking-normal normal-case">
              together
            </span>
          </h1>
          <p aria-live="polite" className="mt-2.5 text-sm text-ink-soft">
            {subtitle}
          </p>
        </div>

        <Button type="button" variant="ghost" size="md" onClick={leave}>
          <LogOut aria-hidden="true" />
          Leave room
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
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start">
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

            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {participants.map((participant) => {
                const isSelf = participant.id === selfId;
                const isHost = participant.id === hostId;
                const stream = isSelf
                  ? localStream
                  : (remoteStreams[participant.id] ?? null);

                return (
                  <li
                    key={participant.id}
                    className="overflow-hidden border border-line-strong bg-paper"
                  >
                    <div className="relative">
                      <ParticipantVideo
                        stream={stream}
                        mirrored={isSelf}
                        name={participant.name}
                        cameraOff={isSelf && live && !localStream}
                      />

                      <span className="absolute top-2 left-2 max-w-[70%] truncate bg-ink/85 px-2 py-1 text-[0.5rem] font-semibold tracking-[0.18em] text-paper uppercase">
                        {participant.name}
                        {isSelf ? " · you" : ""}
                      </span>

                      {isHost ? (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-1 bg-brand px-2 py-1 text-[0.5rem] font-semibold tracking-[0.16em] text-paper uppercase">
                          <Crown className="size-2.5" aria-hidden="true" />
                          Host
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 text-[0.54rem] font-semibold tracking-[0.16em] text-ink-soft uppercase">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "size-1.5 rounded-full",
                            participant.ready ? "bg-brand" : "bg-line-strong",
                          )}
                        />
                        {participant.ready ? "Ready" : "Not ready"}
                      </span>

                      {isSelf ? (
                        <button
                          type="button"
                          onClick={toggleReady}
                          aria-pressed={ready}
                          disabled={!live && status !== "reconnecting"}
                          className={cn(
                            "border px-2.5 py-1.5 text-[0.52rem] font-semibold tracking-[0.16em] uppercase transition-colors disabled:opacity-40",
                            ready
                              ? "border-ink bg-ink text-paper"
                              : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                          )}
                        >
                          {ready ? "Not ready" : "I'm ready"}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}

              {Array.from({ length: openSeats }).map((_, index) => (
                <li
                  key={`open-${index}`}
                  className="flex min-h-[180px] flex-col items-center justify-center gap-2 border border-dashed border-line-strong bg-surface/60 p-4 text-center"
                >
                  <Users className="size-5 text-ink-soft" aria-hidden="true" />
                  <span className="text-[0.56rem] font-semibold tracking-[0.2em] text-ink-soft uppercase">
                    Open seat
                  </span>
                  <span className="text-xs text-ink-soft">
                    Share the link to fill it
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-6 border border-line">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <span className="text-[0.56rem] font-semibold tracking-[0.26em] text-ink-soft uppercase">
                  Capture
                </span>
                <span className="text-[0.54rem] font-semibold tracking-[0.16em] text-ink-soft uppercase">
                  {layout.name} · {layout.shots} shots
                </span>
              </div>

              <div className="p-4">
                {capture.error ? (
                  <p role="alert" className="mb-3 text-sm text-brand">
                    {capture.error}
                  </p>
                ) : null}

                {capture.phase === "idle" ? (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="max-w-[48ch] text-sm leading-relaxed text-ink-soft">
                      The host broadcasts one server-synced start time. Every
                      camera grabs its own frame at that instant, then the strip
                      is composed on each device from the same bytes.
                    </p>
                    {isHost ? (
                      <Button
                        type="button"
                        onClick={startCapture}
                        disabled={status !== "joined"}
                      >
                        <Play aria-hidden="true" />
                        Start countdown
                      </Button>
                    ) : (
                      <span className="text-[0.56rem] font-semibold tracking-[0.18em] text-ink-soft uppercase">
                        Waiting for the host
                      </span>
                    )}
                  </div>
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

                {capture.phase === "countdown" ? (
                  <div className="flex flex-wrap items-center gap-5">
                    <div className="grid size-24 shrink-0 place-items-center border border-ink bg-ink text-paper">
                      <span
                        key={capture.countdown ?? "go"}
                        className="font-display text-4xl leading-none tabular-nums"
                      >
                        {capture.countdown ?? "GO"}
                      </span>
                    </div>
                    <div>
                      <p className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                        Shot {Math.min(capture.shotIndex + 1, capture.shotCount)}{" "}
                        of {capture.shotCount}
                      </p>
                      <p className="mt-1.5 max-w-[44ch] text-sm leading-relaxed text-ink-soft">
                        Hold still — every device captures on the same server
                        tick, then shares its frame peer to peer.
                      </p>
                    </div>
                  </div>
                ) : null}

                {capture.phase === "composing" ? (
                  <p
                    role="status"
                    className="flex items-center gap-2 text-[0.58rem] font-semibold tracking-[0.18em] text-ink-soft uppercase"
                  >
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    Composing the combined strip…
                  </p>
                ) : null}

                {capture.phase === "complete" ? (
                  <div className="space-y-4">
                    {capture.stripUrl ? (
                      <div className="mx-auto w-full max-w-[240px] border border-line-strong bg-paper p-2 shadow-strip">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={capture.stripUrl}
                          alt="Combined booth strip"
                          className="block w-full"
                        />
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.56rem] font-semibold tracking-[0.16em] uppercase">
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
                        {capture.included ? "you're in it" : "you're not in this one"}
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

                    <div className="flex flex-wrap items-center gap-2">
                      {capture.stripUrl ? (
                        <Button asChild variant="secondary">
                          <a
                            href={capture.stripUrl}
                            download={`snapbooth-${layout.id}.png`}
                          >
                            <Download aria-hidden="true" />
                            Save PNG
                          </a>
                        </Button>
                      ) : null}
                      {isHost ? (
                        <Button type="button" onClick={retakeCapture}>
                          <RotateCcw aria-hidden="true" />
                          Retake
                        </Button>
                      ) : (
                        <span className="text-[0.56rem] font-semibold tracking-[0.18em] text-ink-soft uppercase">
                          Ask the host to retake
                        </span>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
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
            </div>

            <p className="text-xs leading-relaxed text-ink-soft">
              Video travels browser-to-browser. The server only swaps connection
              details and time — it never receives your camera, photos, or
              recordings. Rooms expire an hour after the last person leaves.
            </p>
          </aside>
        </div>
      )}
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

type ParticipantVideoProps = {
  stream: MediaStream | null;
  mirrored: boolean;
  name: string;
  cameraOff?: boolean;
};

function ParticipantVideo({
  stream,
  mirrored,
  name,
  cameraOff = false,
}: ParticipantVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    if (!stream) {
      return () => {
        video.srcObject = null;
      };
    }

    const play = () => {
      void video.play().catch(() => {
        // Autoplay can be blocked until a gesture; the muted local feed is
        // already exempt, and remote video resumes on the next interaction.
      });
    };
    play();
    video.addEventListener("loadedmetadata", play);
    return () => {
      video.removeEventListener("loadedmetadata", play);
      video.srcObject = null;
    };
  }, [stream]);

  if (!stream) {
    return (
      <div className="grid aspect-[4/3] w-full place-items-center bg-ink/90 text-center">
        <span className="flex flex-col items-center gap-2 text-[0.54rem] font-semibold tracking-[0.22em] text-paper/70 uppercase">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {cameraOff ? `${name} · camera off` : `${name} connecting`}
        </span>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={mirrored}
      aria-label={`${name}'s camera`}
      className={cn(
        "aspect-[4/3] w-full bg-ink object-cover",
        mirrored && "-scale-x-100",
      )}
    />
  );
}
