type PortraitProps = {
  variant: "short-hair" | "curls" | "waves" | "bun";
  className?: string;
};

const HAIR = {
  "short-hair":
    "M20 42c-1-14 5-24 16-24s17 10 16 24c-2-6-4-9-5-12-4 4-13 5-20 2-3 0-5 4-7 10Z",
  curls:
    "M18 42c-3-13 2-24 10-26 3-4 8-5 12-3 5 2 8 6 8 11 4 4 4 11 1 15-2-4-3-7-5-9-6 4-14 3-19 0-3-1-5 5-7 12Z",
  waves:
    "M19 44c-3-15 3-27 17-27 13 0 19 11 17 27-2-5-4-9-6-11-4 5-12 6-19 2-3-1-6 3-7 7-1-1-2 1-2 2Z",
  bun: "M35 8c-5 0-8 3-7 7-8 3-12 13-10 27 2-6 4-10 7-13 7 3 15 2 21-1 3 3 5 6 7 12 2-14-2-24-10-25 1-4-2-7-8-7Z",
} as const;

export function Portrait({ variant, className }: PortraitProps) {
  return (
    <svg
      viewBox="0 0 72 84"
      className={className}
      role="presentation"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="72" height="84" fill="#ded8ca" />
      <path d="M4 84c2-13 14-20 32-20s30 7 32 20Z" fill="#2a2724" />
      <path d="M26 55h20v12H26Z" fill="#cfbfae" />
      <path d={HAIR[variant]} fill="#1b1916" />
      <circle cx="36" cy="42" r="13" fill="#dccbb9" />
      <path d={HAIR[variant]} fill="#1b1916" opacity="0.96" />
      <circle cx="31" cy="42" r="1.6" fill="#1b1916" />
      <circle cx="41" cy="42" r="1.6" fill="#1b1916" />
      <path
        d="M33 49c2 1.6 4 1.6 6 0"
        stroke="#1b1916"
        strokeWidth="1.3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
