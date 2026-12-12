import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Offline",
  description: "SnapBooth is offline. Reconnect to open the camera.",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <section className="mx-auto flex min-h-[62vh] max-w-2xl flex-col justify-center px-4 py-20 text-center sm:px-6">
      <WifiOff className="mx-auto size-8 text-ink-soft" aria-hidden="true" />
      <p className="eyebrow mt-6">Offline</p>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,2.8rem)] leading-tight font-medium uppercase tracking-[0.12em]">
        The booth needs a connection.
      </h1>
      <p className="mx-auto mt-5 max-w-[46ch] font-display text-lg leading-relaxed text-ink-soft italic">
        The app shell is saved on this device, but the camera, frames, and room
        signaling need the network. Reconnect and try again — nothing you
        captured was uploaded.
      </p>
      <div className="mt-9 flex justify-center">
        <Button asChild size="lg">
          <Link href="/">
            <ArrowLeft aria-hidden="true" />
            Back to SnapBooth
          </Link>
        </Button>
      </div>
    </section>
  );
}
