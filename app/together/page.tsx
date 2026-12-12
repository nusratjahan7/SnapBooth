import type { Metadata } from "next";
import { CreateRoom } from "@/components/together/create-room";

export const metadata: Metadata = {
  title: "Together booths",
  description:
    "Open a private Duo or Squad room, share the link, and take a photo strip together from up to four cameras.",
};

type TogetherPageProps = {
  searchParams: Promise<{ mode?: string | string[] }>;
};

export default async function TogetherPage({ searchParams }: TogetherPageProps) {
  const params = await searchParams;
  const mode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const initialMode = mode === "duo" ? "duo" : "squad";

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <p className="eyebrow">Duo &amp; squad booths</p>
      <h1 className="mt-3 text-[clamp(1.9rem,5vw,3.2rem)] leading-[1.05] font-medium uppercase tracking-[0.1em]">
        Booth{" "}
        <span className="accent-word text-[1.35em] tracking-normal normal-case">
          together
        </span>
      </h1>
      <p className="mt-4 max-w-[58ch] font-display text-base leading-relaxed text-ink-soft italic sm:text-lg">
        Create a private room, send one short link, and everyone joins from their
        own camera. No accounts, no uploads — the strip is assembled from video
        frames in each browser.
      </p>

      <CreateRoom initialMode={initialMode} />
    </section>
  );
}
