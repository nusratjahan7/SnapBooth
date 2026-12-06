import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/lib/content";
import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  size?: "sm" | "md";
  inverse?: boolean;
};

export function Logo({ className, size = "md", inverse = false }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label={`${SITE.name} home`}
      className={cn("group inline-flex items-center gap-2.5", className)}
    >
      <Image
        src={inverse ? "/logo/SNAPBOOTH1.svg" : "/logo/SNAPBOOTH.svg"}
        alt=""
        width={100}
        height={100}
        priority
        className={cn("shrink-0", size === "sm" ? "size-13" : "size-13")}
      />
    </Link>
  );
}
