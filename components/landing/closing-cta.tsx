import Link from "next/link";
import { Camera, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { SITE } from "@/lib/content";

export function ClosingCta() {
  return (
    <section aria-labelledby="cta-heading" className="pb-20 sm:pb-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="relative overflow-hidden rounded-[2rem] border border-ink bg-ink px-6 py-12 text-white sm:px-12 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand/30 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-10 size-64 rounded-full bg-tone-teal/20 blur-3xl"
          />

          <div className="relative max-w-2xl">
            <h2
              id="cta-heading"
              className="text-[clamp(1.9rem,5vw,3rem)] leading-[1.05] font-semibold"
            >
              Your next strip is one{" "}
              <span className="accent-word text-[1.08em] text-brand">click</span>{" "}
              away.
            </h2>
            <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-white/70">
              Open a booth, send the room code, and let the countdown do the
              work. Everything is assembled on your device.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="bg-white text-ink hover:bg-white/90">
                <Link href={SITE.entryHref}>
                  <Camera aria-hidden="true" />
                  Start a booth
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="border-white/30 bg-transparent text-white hover:border-white/60 hover:bg-white/5"
              >
                <Link href={SITE.studioHref}>
                  <LayoutGrid aria-hidden="true" />
                  Explore Studio
                </Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
