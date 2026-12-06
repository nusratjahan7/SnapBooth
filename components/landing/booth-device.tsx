import { Portrait } from "@/components/landing/portrait";
import { cn } from "@/lib/utils";

const SHOTS = [
  { id: "s1", a: "short-hair", b: "waves" },
  { id: "s2", a: "curls", b: "short-hair" },
  { id: "s3", a: "waves", b: "bun" },
  { id: "s4", a: "bun", b: "curls" },
] as const;

export function BoothDevice({ className }: { className?: string }) {
  return (
    <div className={cn("relative pb-16", className)}>
      <div className="relative rounded-[2rem] border border-white/70 bg-[#efece4] px-4 pt-5 pb-4 shadow-strip sm:rounded-[2.4rem] sm:px-5 sm:pt-6">
        <div className="flex items-center justify-center gap-3">
          <span
            aria-hidden="true"
            className="h-14 w-2.5 rounded-full bg-gradient-to-b from-white to-[#dcd7cb] shadow-inner sm:h-16"
          />
          <div
            aria-hidden="true"
            className="relative grid size-20 shrink-0 place-items-center rounded-full bg-[#191714] shadow-inner sm:size-24"
          >
            <span className="absolute inset-2.5 rounded-full border border-white/10" />
            <span className="relative size-11 rounded-full bg-gradient-to-br from-[#403b34] to-[#0a0908] sm:size-12">
              <span className="mt-1.5 ml-1.5 block size-2.5 rounded-full bg-white/30 blur-[1px]" />
            </span>
          </div>
          <span
            aria-hidden="true"
            className="h-14 w-2.5 rounded-full bg-gradient-to-b from-white to-[#dcd7cb] shadow-inner sm:h-16"
          />
        </div>

        <p className="mt-3 text-center font-display text-[0.55rem] font-semibold tracking-[0.3em] text-[#a8a294] uppercase">
          SnapBooth
        </p>

        <span
          aria-hidden="true"
          className="mt-2 block h-1.5 w-full rounded-full bg-[#e3ded2]"
        />
      </div>

      <div className="absolute top-[86%] left-1/2 z-10 w-[58%] -translate-x-1/2 rotate-[-2.5deg] rounded-[3px] bg-white p-2 shadow-strip">
        <div className="grid grid-cols-2 gap-1.5">
          {SHOTS.map((shot) => (
            <div
              key={shot.id}
              className="relative aspect-[4/5] overflow-hidden bg-[#ded8ca]"
            >
              <Portrait variant={shot.a} className="absolute inset-0 size-full" />
              <Portrait
                variant={shot.b}
                className="absolute inset-y-0 right-0 w-1/2 opacity-95"
              />
            </div>
          ))}
        </div>
        <p className="mt-1.5 pb-0.5 text-center font-display text-[0.42rem] tracking-[0.18em] text-[#8d887c] uppercase">
          SnapBooth · 12:40
        </p>
      </div>
    </div>
  );
}
