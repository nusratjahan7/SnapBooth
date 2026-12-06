import type { LucideIcon } from "lucide-react";
import type { Tone } from "@/types";
import { cn } from "@/lib/utils";

const toneClass: Record<Tone, string> = {
  pink: "bg-tone-pink text-ink",
  taupe: "bg-tone-taupe text-ink",
  maroon: "bg-tone-maroon text-brand-soft",
  noir: "bg-tone-noir text-tone-pink",
};

type IconTileProps = {
  icon: LucideIcon;
  tone: Tone;
  className?: string;
};

export function IconTile({ icon: Icon, tone, className }: IconTileProps) {
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-xl border border-ink/35",
        toneClass[tone],
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="size-5" strokeWidth={1.8} />
    </span>
  );
}
