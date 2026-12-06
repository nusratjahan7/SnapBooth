import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[62vh] max-w-2xl flex-col justify-center px-4 py-20 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.16em] text-ink-soft uppercase">
        404
      </p>
      <h1 className="mt-3 text-[clamp(2rem,5.4vw,3rem)] leading-tight font-semibold">
        This booth already packed up.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-ink-soft">
        The page you wanted is not here. Head back to the landing page and pick
        a booth from the header.
      </p>
      <div className="mt-8">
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
