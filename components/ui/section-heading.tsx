import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  id: string;
  title: string;
  accent: string;
  subtitle: string;
  align?: "center" | "start";
  className?: string;
};

export function SectionHeading({
  id,
  title,
  accent,
  subtitle,
  align = "center",
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-5",
        align === "center" ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      <h2
        id={id}
        className="text-[clamp(1.9rem,4.8vw,3.1rem)] leading-[1.12] font-medium uppercase tracking-[0.18em]"
      >
        {title} <span className="accent-word text-[1.35em] tracking-normal">{accent}</span>
      </h2>
      <span
        aria-hidden="true"
        className="h-px w-16 bg-line-strong"
      />
      <p
        className={cn(
          "max-w-[52ch] font-display text-[clamp(1.1rem,2.2vw,1.4rem)] leading-[1.5] text-ink-soft italic",
          align === "center" && "mx-auto",
        )}
      >
        {subtitle}
      </p>
    </div>
  );
}
