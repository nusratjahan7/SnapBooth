import type { LucideIcon } from "lucide-react";
import type { Tone } from "@/types";
import { cn } from "@/lib/utils";

const toneClass: Record<Tone, string> = {
  pink: "border-brand/40 text-brand",
  taupe: "border-line-strong text-ink-soft",
  maroon: "border-ink text-ink",
  noir: "border-ink bg-ink text-paper",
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
        "grid size-12 shrink-0 place-items-center rounded-none border",
        toneClass[tone],
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="size-5" strokeWidth={1.2} />
    </span>
  );
}
