import { Image as ImageIcon, ShieldCheck, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Feature } from "@/types";
import { FEATURES } from "@/lib/content";
import { IconTile } from "@/components/ui/icon-tile";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";

const ICONS: Record<string, LucideIcon> = {
  browser: ImageIcon,
  distance: Users,
  privacy: ShieldCheck,
};

function FeatureCard({ feature, index }: { feature: Feature; index: number }) {
  const Icon = ICONS[feature.id] ?? ImageIcon;
  return (
    <Reveal delay={index * 90} className="h-full">
      <div className="group flex h-full flex-col border-t border-line-strong pt-8">
        <div className="flex items-center justify-between">
          <IconTile icon={Icon} tone={feature.tone} />
          <span className="font-display text-4xl leading-none text-line-strong">
            {String(index + 1).padStart(2, "0")}
          </span>
        </div>
        <h3 className="mt-7 font-display text-2xl leading-tight font-medium tracking-[0.04em] uppercase">
          {feature.title}
        </h3>
        <p className="mt-3 max-w-[34ch] text-sm leading-relaxed text-ink-soft">
          {feature.body}
        </p>
      </div>
    </Reveal>
  );
}

export function MeetSection() {
  return (
    <section
      aria-labelledby="meet-heading"
      className="border-t border-line py-16 sm:py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <SectionHeading
          id="meet-heading"
          title="Meet"
          accent="SnapBooth"
          subtitle="A browser booth for taking photos apart, together. Build a strip on your own, or hand a room code to a partner, a friend group, or the family group chat."
          align="start"
        />

        <div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-12">
          {FEATURES.map((feature, index) => (
            <FeatureCard key={feature.id} feature={feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
