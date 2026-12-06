import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export const metadata: Metadata = {
  title: "Blog",
  description: "Notes from the booth.",
};

export default function BlogPage() {
  return <SectionPlaceholder slug="blog" />;
}
