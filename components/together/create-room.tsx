"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BOOTH_MODES } from "@/lib/strip/layouts";
import {
  isValidRoomCode,
  normalizeRoomCode,
  type CreateAck,
} from "@/lib/together/protocol";
import { createSignalSocket } from "@/lib/together/socket";
import { cn } from "@/lib/utils";

type ModeId = "duo" | "squad";

const CAPACITY: Record<ModeId, number> = { duo: 2, squad: 4 };

type CreateRoomProps = {
  initialMode?: ModeId;
};

export function CreateRoom({ initialMode = "squad" }: CreateRoomProps) {
  const router = useRouter();
  const [creating, setCreating] = useState<ModeId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const create = (mode: ModeId) => {
    if (creating) return;
    setCreating(mode);
    setError(null);

    const socket = createSignalSocket();
    let settled = false;
    let timer: number | null = null;

    const finish = () => {
      if (timer !== null) window.clearTimeout(timer);
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      finish();
      socket.removeAllListeners();
      socket.disconnect();
      setCreating(null);
      setError(message);
    };

    timer = window.setTimeout(() => {
      fail(
        "The signaling service isn't responding. Start it with `npm run dev` in /server.",
      );
    }, 10_000);

    socket.once("connect_error", () => {
      fail(
        "Could not reach the signaling service. Check NEXT_PUBLIC_SIGNAL_URL and try again.",
      );
    });

    socket.once("connect", () => {
      socket.emit(
        "room:create",
        { capacity: CAPACITY[mode] },
        (ack: CreateAck) => {
          if (settled) return;
          if (!ack.ok) {
            fail("Could not create a room right now. Please try again.");
            return;
          }
          settled = true;
          finish();
          router.push(`/r/${ack.code}`);
          // The lobby opens its own socket; this one was only for the code.
          window.setTimeout(() => socket.disconnect(), 1_500);
        },
      );
    });

    socket.connect();
  };

  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeRoomCode(code);
    if (!isValidRoomCode(normalized)) {
      setJoinError("Room codes are 8 characters, like k7m2p9qa.");
      return;
    }
    setJoinError(null);
    router.push(`/r/${normalized}`);
  };

  return (
    <div className="mt-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:items-start">
        <div className="grid gap-4 sm:grid-cols-2">
          {BOOTH_MODES.map((mode) => {
            const id = mode.id as ModeId;
            const recommended = id === initialMode;
            const busy = creating === id;

            return (
              <button
                key={id}
                type="button"
                onClick={() => create(id)}
                disabled={creating !== null}
                className={cn(
                  "group flex flex-col border p-5 text-left transition-colors duration-300 disabled:opacity-60",
                  recommended
                    ? "border-ink bg-surface"
                    : "border-line-strong bg-paper hover:border-ink",
                )}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="font-display text-xl leading-tight font-medium tracking-[0.05em] uppercase">
                    {mode.name}
                  </span>
                  <span className="inline-flex items-center gap-1.5 border border-line-strong px-2 py-1 text-[0.52rem] font-semibold tracking-[0.18em] text-ink-soft uppercase">
                    <Users className="size-2.5" strokeWidth={2} aria-hidden="true" />
                    {mode.capacity}
                  </span>
                </span>

                <span className="mt-3 text-xs leading-relaxed text-ink-soft">
                  {mode.description}
                </span>

                <span className="mt-5 inline-flex items-center gap-2 text-[0.58rem] font-semibold tracking-[0.22em] uppercase">
                  {busy ? (
                    <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="size-3" aria-hidden="true" />
                  )}
                  {busy ? "Opening room…" : `Start a ${id} room`}
                </span>
              </button>
            );
          })}
        </div>

        <aside className="border border-line bg-surface p-5">
          <p className="eyebrow">Have a link?</p>
          <form onSubmit={join} className="mt-3 space-y-2">
            <label htmlFor="room-code" className="sr-only">
              Room code
            </label>
            <input
              id="room-code"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setJoinError(null);
              }}
              placeholder="k7m2p9qa"
              autoComplete="off"
              spellCheck={false}
              className="h-11 w-full border border-line-strong bg-paper px-3 font-mono text-sm tracking-[0.18em] text-ink uppercase outline-none transition-colors focus:border-ink"
            />
            <Button type="submit" variant="secondary" size="md" className="w-full">
              Join room
            </Button>
          </form>
          {joinError ? (
            <p role="alert" className="mt-2 text-xs text-brand">
              {joinError}
            </p>
          ) : null}
          <p className="mt-4 text-xs leading-relaxed text-ink-soft">
            Private by default. Rooms hold up to 4 people and close an hour after
            the last person leaves. Video goes straight between browsers — the
            server only exchanges connection details.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-ink-soft">
            On a strict network? Add a TURN relay in{" "}
            <code className="text-[0.68rem] text-ink">server/.env</code>.
          </p>
        </aside>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-6 border border-brand bg-brand-soft px-4 py-3 text-sm text-brand"
        >
          {error}
        </p>
      ) : null}

      <p className="mt-6 text-xs leading-relaxed text-ink-soft">
        Prefer a solo strip?{" "}
        <Link
          href="/booths"
          className="text-ink underline decoration-line-strong underline-offset-4 hover:text-brand"
        >
          Build one on your own
        </Link>
        .
      </p>
    </div>
  );
}
