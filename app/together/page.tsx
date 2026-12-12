import type { Metadata } from "next";
import { CreateRoom } from "@/components/together/create-room";

export const metadata: Metadata = {
  title: "Together booths",
  description:
    "Open a private Duo or Squad room, share the link, and take a photo strip together from up to four cameras.",
  alternates: { canonical: "/together" },
};

type TogetherPageProps = {
  searchParams: Promise<{ mode?: string | string[] }>;
};

export default async function TogetherPage({ searchParams }: TogetherPageProps) {
  const params = await searchParams;
  const mode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const initialMode = mode === "duo" ? "duo" : "squad";

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <p className="text-[0.54rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
        Duo &amp; squad booths
      </p>
      <h1 className="mt-1 text-[1.6rem] leading-tight font-medium uppercase tracking-[0.08em] sm:text-[1.9rem]">
        Start a room
      </h1>
      <p className="mt-1 max-w-[56ch] text-xs leading-relaxed text-ink-soft sm:text-sm">
        Create a private room or join with a code. The camera stays on each
        device; the studio only exchanges connection details.
      </p>

      <CreateRoom initialMode={initialMode} />
    </section>
  );
}
