import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

const buttonStyle = cva(
  "inline-flex h-8 disabled-look cursor-pointer items-center justify-center rounded-lg border px-3 text-body font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        primary:
          "border-accent bg-accent text-on-accent enabled:not-aria-disabled:hover:border-accent-hover enabled:not-aria-disabled:hover:bg-accent-hover disabled:bg-surface-raised aria-disabled:bg-surface-raised",
        secondary:
          "border-line-strong bg-transparent text-ink enabled:not-aria-disabled:hover:bg-surface-raised",
      },
    },
    defaultVariants: { variant: "secondary" },
  },
);

interface ButtonProps
  extends ComponentProps<"button">, VariantProps<typeof buttonStyle> {}

export const Button = ({ variant, className, ...props }: ButtonProps) => (
  <button
    type="button"
    {...props}
    className={cn(buttonStyle({ variant }), className)}
  />
);
