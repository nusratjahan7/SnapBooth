import { Heart, PartyPopper, Star, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { UseCase } from "@/types";
import { USE_CASES } from "@/lib/content";
import { IconTile } from "@/components/ui/icon-tile";
import { Reveal, RevealItem } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";

const ICONS: Record<string, LucideIcon> = {
  couples: Heart,
  friends: PartyPopper,
  parties: Star,
  solo: User,
};

function UseCaseCard({ useCase }: { useCase: UseCase }) {
  const Icon = ICONS[useCase.id] ?? Star;
  return (
    <RevealItem className="flex h-full flex-col rounded-card border border-ink/70 bg-white p-6 transition-transform duration-300 hover:-translate-y-1 motion-reduce:hover:translate-y-0 sm:p-7">
      <IconTile icon={Icon} tone={useCase.tone} />
      <h3 className="mt-5 text-xl leading-tight font-semibold">
        {useCase.title}
      </h3>
      <p className="mt-2.5 text-[0.95rem] leading-relaxed text-ink-soft">
        {useCase.body}
      </p>
    </RevealItem>
  );
}

export function UseCasesSection() {
  return (
    <section aria-labelledby="uses-heading" className="py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          id="uses-heading"
          title="Made for every"
          accent="occasion"
          subtitle="From a date night across two time zones to a solo portrait for the back of a phone case, here is where the booth earns its keep."
        />

        <Reveal className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((useCase) => (
            <UseCaseCard key={useCase.id} useCase={useCase} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}
