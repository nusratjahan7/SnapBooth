import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export const metadata: Metadata = {
  title: "Studio",
  description: "Design the frame your strips will wear.",
  alternates: { canonical: "/studio" },
};

export default function StudioPage() {
  return <SectionPlaceholder slug="studio" />;
}
