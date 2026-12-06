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
import { Reveal } from "@/components/ui/reveal";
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
    <Reveal delay={index * 90} className="h-full">
      <div className="flex h-full flex-col">
        <div className="flex items-baseline gap-3 border-b border-line pb-4">
          <span className="font-display text-5xl leading-none font-light text-brand">
            {String(index + 1).padStart(2, "0")}
          </span>
          <Icon
            className="size-5 shrink-0 text-ink-soft"
            strokeWidth={1.2}
            aria-hidden="true"
          />
        </div>
        <h3 className="mt-6 font-display text-xl leading-tight font-medium tracking-[0.06em] uppercase">
          {step.title}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          {step.body}
        </p>
      </div>
    </Reveal>
  );
}

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="scroll-mt-24 border-t border-line bg-surface py-16 sm:py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <SectionHeading
          id="how-heading"
          title="How it"
          accent="works"
          subtitle="Four steps between opening the tab and holding the strip. Nothing to install, nothing to sign up for."
        />

        <div className="mt-14 grid gap-10 sm:grid-cols-2 sm:gap-x-12 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <StepCard key={step.id} step={step} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
