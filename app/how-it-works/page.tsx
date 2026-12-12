import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export const metadata: Metadata = {
  title: "How it works",
  description: "Four steps between opening the tab and saving a strip.",
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return <SectionPlaceholder slug="how-it-works" />;
}
