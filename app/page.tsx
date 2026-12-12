import type { Metadata } from "next";
import { ClosingCta } from "@/components/landing/closing-cta";
import { FaqSection } from "@/components/landing/faq-section";
import { Hero } from "@/components/landing/hero";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";
import { MeetSection } from "@/components/landing/meet-section";
import { UseCasesSection } from "@/components/landing/use-cases-section";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <MeetSection />
      <HowItWorksSection />
      <UseCasesSection />
      <FaqSection />
      <ClosingCta />
    </>
  );
}
