import { Heart, PartyPopper, Star, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { UseCase } from "@/types";
import { USE_CASES } from "@/lib/content";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";

const ICONS: Record<string, LucideIcon> = {
  couples: Heart,
  friends: PartyPopper,
  parties: Star,
  solo: User,
};

function UseCaseCard({ useCase, index }: { useCase: UseCase; index: number }) {
  const Icon = ICONS[useCase.id] ?? Star;
  return (
    <Reveal delay={index * 90} className="h-full">
      <div className="group flex h-full flex-col border border-line bg-paper p-7 transition-colors duration-300 hover:border-ink/40">
        <Icon
          className="size-6 text-brand"
          strokeWidth={1.2}
          aria-hidden="true"
        />
        <h3 className="mt-8 font-display text-2xl leading-tight font-medium tracking-[0.04em] uppercase">
          {useCase.title}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          {useCase.body}
        </p>
      </div>
    </Reveal>
  );
}

export function UseCasesSection() {
  return (
    <section
      aria-labelledby="uses-heading"
      className="border-t border-line py-16 sm:py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <SectionHeading
          id="uses-heading"
          title="Made for every"
          accent="occasion"
          subtitle="From a date night across two time zones to a solo portrait for the back of a phone case, here is where the booth earns its keep."
        />

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((useCase, index) => (
            <UseCaseCard key={useCase.id} useCase={useCase} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
