import Link from "next/link";
import { Camera, LayoutGrid } from "lucide-react";
import { BoothDevice } from "@/components/landing/booth-device";
import { PinCard } from "@/components/landing/pin-card";
import { WorldMap } from "@/components/landing/world-map";
import { Button } from "@/components/ui/button";
import { HERO, LOCATION_PINS, SITE } from "@/lib/content";

const PROOF = [
  { term: "No install", detail: "runs in the tab you have open" },
  { term: "No uploads", detail: "frames built on your device" },
  { term: "Up to 4", detail: "faces in a single strip" },
];

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden">
      <WorldMap
        className="pointer-events-none absolute top-1/2 left-1/2 h-[420px] w-[900px] -translate-x-1/2 -translate-y-1/2 text-[#d8d3c8] opacity-60 sm:h-[520px] sm:w-[1100px] lg:h-[600px] lg:w-[1280px]"
        routeFrom={[112, 44]}
        routeTo={[198, 62]}
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-12 lg:px-8 lg:pt-14 lg:pb-24">
        <div className="relative z-10 max-w-[38rem]">
          <p className="inline-flex items-center gap-2 rounded-full border border-ink/25 bg-white/80 px-3.5 py-1.5 text-[0.7rem] font-medium tracking-wide backdrop-blur-sm sm:text-xs">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand/70 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-brand" />
            </span>
            {HERO.eyebrow}
          </p>

          <h1
            id="hero-heading"
            className="mt-5 text-[clamp(2.4rem,7.2vw,4.4rem)] leading-[0.98] font-bold"
          >
            {HERO.headline.before}{" "}
            <span className="accent-word text-[1.06em]">
              {HERO.headline.accent}
            </span>{" "}
            {HERO.headline.after}
          </h1>

          <p className="mt-5 max-w-[42ch] text-[clamp(1rem,2.4vw,1.2rem)] leading-relaxed text-ink-soft">
            {HERO.body}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg">
              <Link href={SITE.entryHref}>
                <Camera aria-hidden="true" />
                Start a booth
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href={SITE.studioHref}>
                <LayoutGrid aria-hidden="true" />
                Explore Studio
              </Link>
            </Button>
          </div>

          <dl className="mt-9 flex flex-wrap gap-x-8 gap-y-3">
            {PROOF.map((item) => (
              <div key={item.term}>
                <dt className="text-sm font-semibold">{item.term}</dt>
                <dd className="text-xs text-ink-soft">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative z-0 mx-auto w-full max-w-[420px] px-10 py-6 sm:px-14 lg:px-8">
          <div className="relative mx-auto w-full max-w-[276px]">
            <BoothDevice />

            {LOCATION_PINS[0] ? (
              <PinCard
                pin={LOCATION_PINS[0]}
                className="-top-4 -left-10 sm:-left-14 lg:-left-16"
              />
            ) : null}

            {LOCATION_PINS[1] ? (
              <PinCard
                pin={LOCATION_PINS[1]}
                className="-right-8 bottom-8 sm:-right-12 lg:-right-14"
              />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
