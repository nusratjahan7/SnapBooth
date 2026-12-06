import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export const metadata: Metadata = {
  title: "Booths",
  description: "Solo, Duo, and Squad booths for taking strips together.",
};

export default function BoothsPage() {
  return <SectionPlaceholder slug="booths" />;
}
