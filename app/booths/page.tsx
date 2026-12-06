import type { Metadata } from "next";
import { BoothWizard } from "@/components/booths/booth-wizard";

export const metadata: Metadata = {
  title: "Booths",
  description:
    "Choose a layout, design a frame, and build a photo strip in your browser.",
};

export default function BoothsPage() {
  return <BoothWizard />;
}
