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
        "flex flex-col gap-4",
        align === "center" ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      <h2
        id={id}
        className="text-[clamp(2rem,5.4vw,3.5rem)] leading-[1.05] font-semibold"
      >
        {title} <span className="accent-word">{accent}</span>
      </h2>
      <p
        className={cn(
          "max-w-[46ch] text-[clamp(1rem,2.2vw,1.25rem)] leading-relaxed text-ink-soft",
          align === "center" && "mx-auto",
        )}
      >
        {subtitle}
      </p>
    </div>
  );
}
