"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2, Users } from "lucide-react";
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
    <div className="mt-5 space-y-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:items-start">
        <div className="overflow-hidden rounded-2xl border border-line-strong bg-paper">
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
                  "flex min-h-[76px] w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition-colors last:border-b-0 active:bg-surface disabled:opacity-60",
                  recommended && "bg-surface/60",
                )}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-ink">
                  <Users className="size-4" strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[0.72rem] font-semibold tracking-[0.08em] uppercase">
                    {mode.name.replace(" Booth", "")}
                    <span className="rounded-full border border-line-strong px-1.5 py-0.5 text-[0.44rem] font-semibold tracking-[0.1em] text-ink-soft">
                      {mode.capacity}
                    </span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[0.68rem] leading-snug text-ink-soft">
                    {mode.description}
                  </span>
                </span>
                {busy ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <ChevronRight className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        <form onSubmit={join} className="rounded-2xl border border-line p-4">
          <label
            htmlFor="room-code"
            className="text-[0.54rem] font-semibold tracking-[0.2em] text-ink-soft uppercase"
          >
            Have a link?
          </label>
          <div className="mt-2 flex gap-2">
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
              className="h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-paper px-3 font-mono text-sm tracking-[0.16em] text-ink uppercase outline-none transition-colors focus:border-ink"
            />
            <Button type="submit" size="md" className="shrink-0 px-4">
              Join
            </Button>
          </div>
          {joinError ? (
            <p role="alert" className="mt-2 text-xs text-brand">
              {joinError}
            </p>
          ) : null}
        </form>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-brand bg-brand-soft px-3 py-2 text-xs leading-relaxed text-brand"
        >
          {error}
        </p>
      ) : null}

      <p className="px-1 text-[0.64rem] leading-relaxed text-ink-soft">
        Private by default. Up to 4 people; rooms close after an hour of
        inactivity. Video stays peer-to-peer.
      </p>
    </div>
  );
}
