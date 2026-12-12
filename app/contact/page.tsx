import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export const metadata: Metadata = {
  title: "Contact",
  description: "Send a bug report, a frame request, or an accessibility note.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return <SectionPlaceholder slug="contact" />;
}
