import { Portrait } from "@/components/landing/portrait";
import { cn } from "@/lib/utils";

const SHOTS = [
  { id: "s1", a: "short-hair", b: "waves", tone: "bg-tone-pink" },
  { id: "s2", a: "curls", b: "short-hair", tone: "bg-tone-taupe" },
  { id: "s3", a: "waves", b: "bun", tone: "bg-surface-pink" },
  { id: "s4", a: "bun", b: "curls", tone: "bg-tone-pink" },
] as const;

export function BoothDevice({ className }: { className?: string }) {
  return (
    <div className={cn("relative flex flex-col items-center", className)}>
      <div className="relative z-0 w-full rounded-t-[999px] border border-line-strong bg-surface px-4 pt-6 pb-10 sm:px-5">
        <div className="flex items-center justify-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-14 w-1.5 rounded-full bg-line-strong sm:h-16"
          />
          <div
            aria-hidden="true"
            className="relative grid size-[78px] shrink-0 place-items-center rounded-full border border-ink bg-ink shadow-inner sm:size-24"
          >
            <span className="absolute inset-2.5 rounded-full border border-paper/15" />
            <span className="relative size-10 rounded-full bg-gradient-to-br from-[#9c5a3c] to-[#2a2724] sm:size-12">
              <span className="mt-1.5 ml-1.5 block size-2.5 rounded-full bg-paper/30 blur-[1px]" />
            </span>
          </div>
          <span
            aria-hidden="true"
            className="h-14 w-1.5 rounded-full bg-line-strong sm:h-16"
          />
        </div>

        <p className="mt-3 text-center text-[0.44rem] font-semibold tracking-[0.42em] text-ink-soft uppercase">
          SnapBooth
        </p>
      </div>

      <div className="relative z-10 -mt-6 w-[56%] overflow-hidden border border-line-strong bg-paper p-1.5 shadow-strip">
        <div className="strip-eject grid grid-cols-2 gap-1 motion-reduce:animate-none">
          {SHOTS.map((shot) => (
            <div
              key={shot.id}
              className={cn("relative aspect-[4/5] overflow-hidden", shot.tone)}
            >
              <Portrait variant={shot.a} className="absolute inset-0 size-full" />
              <Portrait
                variant={shot.b}
                className="absolute inset-y-0 right-0 w-1/2 opacity-95"
              />
            </div>
          ))}
        </div>
        <p className="mt-1.5 pb-0.5 text-center text-[0.38rem] tracking-[0.34em] text-ink-soft uppercase">
          SnapBooth · 12:40
        </p>
      </div>
    </div>
  );
}
