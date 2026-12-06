import { MapPin } from "lucide-react";
import type { LocationPin } from "@/types";
import { Portrait } from "@/components/landing/portrait";
import { cn } from "@/lib/utils";

type PinCardProps = {
  pin: LocationPin;
  className?: string;
};

export function PinCard({ pin, className }: PinCardProps) {
  return (
    <div
      className={cn(
        "absolute z-20 flex w-[76px] flex-col items-center sm:w-[92px]",
        className,
      )}
    >
      <MapPin
        className="size-4 text-ink drop-shadow-sm sm:size-5"
        strokeWidth={1.6}
        aria-hidden="true"
      />
      <div className="mt-1 border border-ink/20 bg-paper p-[3px] shadow-lift sm:p-1">
        <Portrait
          variant={pin.avatar}
          className="size-12 overflow-hidden rounded-full sm:size-14"
        />
      </div>
      <div className="mt-1.5 bg-paper px-2 py-1 text-center">
        <p className="text-[0.58rem] leading-tight font-semibold tracking-[0.12em] uppercase sm:text-[0.62rem]">
          {pin.city}
        </p>
        <p className="text-[0.5rem] leading-tight tracking-[0.08em] text-ink-soft sm:text-[0.55rem]">
          {pin.region}
        </p>
      </div>
    </div>
  );
}
