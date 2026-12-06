import Link from "next/link";
import { SITE } from "@/lib/content";
import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  size?: "sm" | "md";
};

export function Logo({ className, size = "md" }: LogoProps) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-baseline font-display font-semibold tracking-[-0.045em] text-ink",
        size === "sm" ? "text-xl" : "text-2xl sm:text-[1.7rem]",
        className,
      )}
      aria-label={`${SITE.name} home`}
    >
      <span className="text-brand">Snap</span>
      <span>Booth</span>
    </Link>
  );
}
