import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[62vh] max-w-2xl flex-col justify-center px-4 py-20 sm:px-6">
      <p className="text-[0.62rem] font-semibold tracking-[0.3em] text-ink-soft uppercase">
        404
      </p>
      <h1 className="mt-4 text-[clamp(1.9rem,5vw,2.8rem)] leading-tight font-medium uppercase tracking-[0.12em]">
        This booth already packed up.
      </h1>
      <p className="mt-5 font-display text-lg leading-relaxed text-ink-soft italic">
        The page you wanted is not here. Head back to the landing page and pick
        a booth from the header.
      </p>
      <div className="mt-9">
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
