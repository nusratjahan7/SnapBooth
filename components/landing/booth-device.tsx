import Image from "next/image";
import { cn } from "@/lib/utils";

export function BoothDevice({ className }: { className?: string }) {
  return (
    <div className={cn("relative w-full pb-[26%]", className)}>
      <div className="relative z-0 aspect-[5/6] w-full rounded-[2.25rem] border border-line-strong bg-[linear-gradient(160deg,#faf6f0_0%,#f1e9dd_100%)] shadow-lift">
        <span
          aria-hidden="true"
          className="absolute top-[10%] left-[9%] h-[20%] w-[6.5%] rounded-full bg-white ring-1 ring-white/80 shadow-[0_0_16px_4px_rgba(255,255,255,0.9),inset_0_0_6px_rgba(42,39,36,0.06)]"
        />
        <span
          aria-hidden="true"
          className="absolute top-[10%] right-[9%] h-[20%] w-[6.5%] rounded-full bg-white ring-1 ring-white/80 shadow-[0_0_16px_4px_rgba(255,255,255,0.9),inset_0_0_6px_rgba(42,39,36,0.06)]"
        />

        <div
          aria-hidden="true"
          className="absolute top-[15%] left-1/2 grid aspect-square w-[32%] -translate-x-1/2 place-items-center rounded-full border border-ink bg-ink shadow-[0_10px_24px_-10px_rgba(42,39,36,0.6)]"
        >
          <span className="absolute inset-[8%] rounded-full border border-paper/15" />
          <span className="absolute inset-[20%] rounded-full border border-paper/10" />
          <span className="relative size-[34%] rounded-full bg-[radial-gradient(circle_at_32%_28%,#b5794f_0%,#6b3b26_38%,#1a1613_100%)]">
            <span className="mt-[16%] ml-[16%] block size-[26%] rounded-full bg-white/45 blur-[1px]" />
          </span>
        </div>

        <div
          aria-hidden="true"
          className="absolute top-[48%] left-1/2 h-[4%] w-[66%] -translate-x-1/2 rounded-full bg-ink shadow-[0_6px_14px_-6px_rgba(42,39,36,0.5)]"
        >
          <span className="absolute inset-x-[5%] top-[40%] h-[14%] rounded-full bg-paper/20" />
        </div>

        <div className="strip-eject absolute top-[51%] left-1/2 z-10 w-[46%] -translate-x-1/2 bg-paper p-[5px] shadow-strip motion-reduce:animate-none">
          <Image
            src="/assets/booth.jpeg"
            alt="A four-cut photobooth strip of a couple posing together"
            width={736}
            height={1308}
            sizes="(min-width: 1024px) 160px, (min-width: 640px) 140px, 110px"
            priority
            className="h-auto w-full"
          />
          <p className="mt-[3px] pb-[1px] text-center text-[0.4rem] tracking-[0.3em] text-ink-soft uppercase">
            SnapBooth · 12:40
          </p>
        </div>
      </div>
    </div>
  );
}
