"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[snapbooth] route error", error);
  }, [error]);

  return (
    <section
      role="alert"
      className="mx-auto flex min-h-[62vh] max-w-2xl flex-col justify-center px-4 py-20 sm:px-6"
    >
      <p className="eyebrow">Something broke</p>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,2.8rem)] leading-tight font-medium uppercase tracking-[0.12em]">
        The booth hit a snag.
      </h1>
      <p className="mt-5 font-display text-lg leading-relaxed text-ink-soft italic">
        Nothing you captured was uploaded. Try again — if it keeps happening,
        reload the page and start a fresh booth.
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
        <Button type="button" size="lg" onClick={reset}>
          <RotateCcw aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/">
            <ArrowLeft aria-hidden="true" />
            Back to SnapBooth
          </Link>
        </Button>
      </div>
    </section>
  );
}
