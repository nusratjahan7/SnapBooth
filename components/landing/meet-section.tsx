import { Image as ImageIcon, ShieldCheck, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Feature } from "@/types";
import { FEATURES } from "@/lib/content";
import { IconTile } from "@/components/ui/icon-tile";
import { Reveal, RevealItem } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";

const ICONS: Record<string, LucideIcon> = {
  browser: ImageIcon,
  distance: Users,
  privacy: ShieldCheck,
};

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon = ICONS[feature.id] ?? ImageIcon;
  return (
    <RevealItem className="flex h-full flex-col rounded-card border border-ink/70 bg-white p-6 transition-transform duration-300 hover:-translate-y-1 motion-reduce:hover:translate-y-0 sm:p-7">
      <IconTile icon={Icon} tone={feature.tone} />
      <h3 className="mt-5 text-xl font-semibold">{feature.title}</h3>
      <p className="mt-2.5 text-[0.95rem] leading-relaxed text-ink-soft">
        {feature.body}
      </p>
    </RevealItem>
  );
}

export function MeetSection() {
  return (
    <section aria-labelledby="meet-heading" className="py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          id="meet-heading"
          title="Meet"
          accent="SnapBooth"
          subtitle="A browser booth for taking photos apart, together. Build a strip on your own, or hand a room code to a partner, a friend group, or the family group chat."
        />

        <Reveal className="mt-12 grid gap-5 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.id} feature={feature} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}
