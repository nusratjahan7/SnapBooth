import type { Metadata } from "next";
import Link from "next/link";
import { Lobby } from "@/components/together/lobby";
import {
  isValidRoomCode,
  normalizeRoomCode,
} from "@/lib/together/protocol";

export const metadata: Metadata = {
  title: "Photo booth room",
  description: "Your private SnapBooth room.",
  robots: { index: false, follow: false },
};

type RoomPageProps = {
  params: Promise<{ code: string }>;
};

export default async function RoomPage({ params }: RoomPageProps) {
  const { code } = await params;
  const normalized = normalizeRoomCode(code);

  if (!isValidRoomCode(normalized)) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center sm:py-24">
        <p className="eyebrow">Room link</p>
        <h1 className="mt-3 font-display text-2xl uppercase tracking-[0.06em]">
          This link isn&apos;t valid
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          Room links look like <code>/r/k7m2p9qa</code>. Ask the host to share
          theirs again.
        </p>
        <Link
          href="/together"
          className="mt-6 inline-block text-[0.58rem] font-semibold tracking-[0.22em] text-ink uppercase underline decoration-line-strong underline-offset-4 hover:text-brand"
        >
          Start a room
        </Link>
      </section>
    );
  }

  return <Lobby code={normalized} />;
}
