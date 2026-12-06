import {
  Camera,
  Download,
  Image as ImageIcon,
  Timer,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Step } from "@/types";
import { STEPS } from "@/lib/content";
import { IconTile } from "@/components/ui/icon-tile";
import { Reveal, RevealItem } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";

const ICONS: Record<string, LucideIcon> = {
  choose: Users,
  style: Camera,
  pose: Timer,
  save: Download,
};

function StepCard({ step, index }: { step: Step; index: number }) {
  const Icon = ICONS[step.id] ?? ImageIcon;
  return (
    <RevealItem className="flex h-full flex-col rounded-card border border-ink/70 bg-white p-6 sm:p-7">
      <div className="flex items-center justify-between">
        <IconTile icon={Icon} tone={step.tone} />
        <span className="font-display text-3xl font-semibold text-line-strong">
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>
      <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
      <p className="mt-2.5 text-[0.95rem] leading-relaxed text-ink-soft">
        {step.body}
      </p>
    </RevealItem>
  );
}

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="scroll-mt-24 py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          id="how-heading"
          title="How it"
          accent="works"
          subtitle="Four steps between opening the tab and holding the strip. Nothing to install, nothing to sign up for."
        />

        <Reveal className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <StepCard key={step.id} step={step} index={index} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}
