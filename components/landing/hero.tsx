import Link from "next/link";
import { Camera, LayoutGrid } from "lucide-react";
import { BoothDevice } from "@/components/landing/booth-device";
import { PinCard } from "@/components/landing/pin-card";
import { WorldMap } from "@/components/landing/world-map";
import { Button } from "@/components/ui/button";
import { HERO, LOCATION_PINS } from "@/lib/content";

const PROOF = [
  { term: "No install", detail: "Runs in the tab you have open" },
  { term: "No uploads", detail: "Frames built on your device" },
  { term: "Up to 4", detail: "Faces in a single strip" },
];

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden">
      <WorldMap
        className="pointer-events-none absolute top-[78%] right-[-30%] h-[320px] w-[520px] -translate-y-1/2 text-line-strong opacity-40 sm:top-[62%] sm:right-[-10%] sm:h-[460px] sm:w-[720px] lg:top-1/2 lg:right-[-4%] lg:h-[560px] lg:w-[820px]"
        routeFrom={[112, 44]}
        routeTo={[198, 62]}
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-10 lg:px-10 lg:pt-24 lg:pb-28">
        <div className="relative z-10 max-w-[40rem]">
          <p className="eyebrow inline-flex items-center gap-3">
            <span aria-hidden="true" className="h-px w-8 bg-line-strong" />
            {HERO.eyebrow}
          </p>

          <h1
            id="hero-heading"
            className="mt-7 text-[clamp(2.3rem,6.4vw,4.5rem)] leading-[1.02] font-medium uppercase tracking-[0.12em]"
          >
            {HERO.headline.before}{" "}
            <span className="accent-word text-[1.5em] tracking-normal normal-case">
              {HERO.headline.accent}
            </span>{" "}
            {HERO.headline.after}
          </h1>

          <p className="mt-7 max-w-[42ch] font-display text-[clamp(1.15rem,2.4vw,1.4rem)] leading-[1.55] text-ink-soft italic">
            {HERO.body}
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Button asChild size="lg">
              <Link href={HERO.primaryCta.href}>
                <Camera aria-hidden="true" />
                {HERO.primaryCta.label}
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href={HERO.secondaryCta.href}>
                <LayoutGrid aria-hidden="true" />
                {HERO.secondaryCta.label}
              </Link>
            </Button>
          </div>

          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-x-4 gap-y-5 border-t border-line pt-7 sm:mt-14 sm:gap-6 sm:pt-8">
            {PROOF.map((item) => (
              <div key={item.term}>
                <dt className="text-[0.6rem] font-semibold tracking-[0.18em] uppercase sm:text-[0.66rem] sm:tracking-[0.22em]">
                  {item.term}
                </dt>
                <dd className="mt-1.5 text-[0.7rem] leading-relaxed text-ink-soft sm:text-xs">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative z-0 mx-auto w-full max-w-[420px] lg:max-w-none">
          <div className="relative mx-auto w-full max-w-[224px] pt-12 pb-2 sm:max-w-[280px]">
            <BoothDevice />

            {LOCATION_PINS[0] ? (
              <PinCard
                pin={LOCATION_PINS[0]}
                className="top-0 -left-6 float-pin motion-reduce:animate-none sm:-top-1 sm:-left-10"
              />
            ) : null}

            {LOCATION_PINS[1] ? (
              <PinCard
                pin={LOCATION_PINS[1]}
                className="bottom-2 -right-8 float-pin [animation-delay:1.6s] motion-reduce:animate-none sm:bottom-4 sm:-right-8"
              />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
