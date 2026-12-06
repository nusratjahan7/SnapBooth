import { Plus } from "lucide-react";
import { FAQS } from "@/lib/content";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";

export function FaqSection() {
  return (
    <section
      aria-labelledby="faq-heading"
      className="border-t border-line py-16 sm:py-20 lg:py-28"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-10">
        <SectionHeading
          id="faq-heading"
          title="Questions,"
          accent="answered"
          subtitle="Everything you might wonder before you open a booth — from accounts and uploads to how many people can squeeze into one strip."
        />

        <Reveal className="mt-12 border-t border-line">
          {FAQS.map((faq) => (
            <details
              key={faq.id}
              className="group border-b border-line"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left [&::-webkit-details-marker]:hidden">
                <span className="font-display text-lg leading-snug font-medium tracking-[0.02em] sm:text-xl">
                  {faq.question}
                </span>
                <span className="grid size-8 shrink-0 place-items-center border border-line-strong text-ink transition-colors duration-300 group-open:border-brand group-open:text-brand">
                  <Plus
                    className="size-4 transition-transform duration-300 group-open:rotate-45"
                    strokeWidth={1.4}
                    aria-hidden="true"
                  />
                </span>
              </summary>
              <p className="max-w-[62ch] pb-6 font-display text-base leading-[1.6] text-ink-soft italic sm:text-lg">
                {faq.answer}
              </p>
            </details>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
