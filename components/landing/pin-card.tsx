import Image from "next/image";
import { MapPin } from "lucide-react";
import type { LocationPin } from "@/types";
import { cn } from "@/lib/utils";

type PinCardProps = {
  pin: LocationPin;
  className?: string;
};

export function PinCard({ pin, className }: PinCardProps) {
  return (
    <div
      className={cn(
        "absolute z-20 flex w-[84px] flex-col items-center sm:w-[96px]",
        className,
      )}
    >
      <MapPin
        className="size-4 text-[#f12850] drop-shadow-sm sm:size-5"
        strokeWidth={2.2}
        aria-hidden="true"
      />
      <div className="relative mt-1 grid place-items-center">
        <span
          aria-hidden="true"
          className="pin-pulse absolute size-[70px] rounded-full border-2 border-[#f12850] motion-reduce:animate-none sm:size-[86px]"
        />
        <Image
          src={pin.photo}
          alt={`${pin.city}, ${pin.region}`}
          width={160}
          height={160}
          sizes="(min-width: 640px) 60px, 48px"
          className="relative size-12 rounded-full object-cover object-center shadow-[0_8px_24px_rgba(0,0,0,0.12)] sm:size-[60px]"
        />
      </div>
      <div className="mt-2.5 rounded-[14px] border border-ink/5 bg-paper/85 px-2.5 py-1.5 text-center shadow-[0_4px_12px_rgba(0,0,0,0.05)] backdrop-blur-sm">
        <p className="text-[0.6rem] leading-tight font-semibold tracking-[0.1em] uppercase sm:text-[0.64rem]">
          {pin.city}
        </p>
        <p className="mt-0.5 text-[0.52rem] leading-tight tracking-[0.06em] text-ink-soft sm:text-[0.56rem]">
          {pin.region}
        </p>
      </div>
    </div>
  );
}
