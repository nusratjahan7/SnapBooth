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
        "absolute z-20 flex w-[86px] flex-col items-center sm:w-[96px]",
        className,
      )}
    >
      <MapPin
        className="size-5 text-brand drop-shadow-sm"
        strokeWidth={2.4}
        aria-hidden="true"
      />
      <div className="mt-0.5 rounded-full border-2 border-brand/45 bg-white p-1 shadow-lift">
        <Portrait
          variant={pin.avatar}
          className="size-14 overflow-hidden rounded-full sm:size-16"
        />
      </div>
      <div className="mt-1.5 rounded-lg border border-line bg-white px-2 py-1 text-center shadow-card">
        <p className="text-[0.65rem] leading-tight font-semibold">{pin.city}</p>
        <p className="text-[0.58rem] leading-tight text-ink-soft">
          {pin.region}
        </p>
      </div>
    </div>
  );
}
