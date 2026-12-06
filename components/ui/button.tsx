import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2.5 rounded-none text-[0.7rem] font-semibold uppercase tracking-[0.28em] transition-colors duration-300 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:stroke-[1.4]",
  {
    variants: {
      variant: {
        primary:
          "border border-ink bg-ink text-paper hover:border-brand hover:bg-brand",
        secondary:
          "border border-line-strong bg-transparent text-ink hover:border-ink hover:bg-ink hover:text-paper",
        ghost:
          "border border-transparent text-ink hover:border-line-strong hover:text-brand",
      },
      size: {
        sm: "h-9 px-4 text-[0.62rem] tracking-[0.24em]",
        md: "h-11 px-6",
        lg: "h-12 px-8 text-[0.7rem] sm:h-[3.25rem] sm:px-10",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
