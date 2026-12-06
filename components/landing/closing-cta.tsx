import Link from "next/link";
import { Camera, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { HERO } from "@/lib/content";

export function ClosingCta() {
  return (
    <section aria-labelledby="cta-heading" className="pb-20 sm:pb-24 lg:pb-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <Reveal className="on-dark relative overflow-hidden bg-ink px-6 py-16 text-paper sm:px-12 sm:py-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full border border-paper/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-40 -left-24 size-96 rounded-full border border-paper/10"
          />

          <div className="relative mx-auto flex max-w-2xl flex-col items-center text-center">
            <p className="text-[0.62rem] font-semibold tracking-[0.3em] text-paper/45 uppercase">
              Ready when you are
            </p>
            <h2
              id="cta-heading"
              className="mt-6 text-[clamp(1.9rem,5vw,3rem)] leading-[1.15] font-medium uppercase tracking-[0.14em]"
            >
              Your next strip is one{" "}
              <span className="accent-word text-[1.55em] tracking-normal normal-case text-brand-soft">
                click
              </span>{" "}
              away.
            </h2>
            <p className="mt-6 max-w-[44ch] font-display text-lg leading-relaxed text-paper/65 italic">
              Open a booth, send the room code, and let the countdown do the
              work. Everything is assembled on your device.
            </p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="border-paper bg-paper text-ink hover:border-brand-soft hover:bg-brand-soft"
              >
                <Link href={HERO.primaryCta.href}>
                  <Camera aria-hidden="true" />
                  {HERO.primaryCta.label}
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="border-paper/30 bg-transparent text-paper hover:border-paper hover:bg-transparent"
              >
                <Link href={HERO.secondaryCta.href}>
                  <LayoutGrid aria-hidden="true" />
                  {HERO.secondaryCta.label}
                </Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
