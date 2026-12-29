import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/shared/lib/cn";

const symbolStyle = cva("inline-block size-2.5 shrink-0", {
  variants: {
    kind: {
      blocked: "rounded-xs bg-state-blocked",
      passed: "rounded-full bg-state-passed",
      estimate: "rounded-xs border hatch text-state-estimate",
      running: "animate-running rounded-full border-2 border-state-running",
      neutral:
        "rounded-full border-3 border-transparent bg-state-neutral bg-clip-padding",
      none: "h-0 border-t border-dashed border-state-none",
    },
  },
});

export type StatusKind = NonNullable<VariantProps<typeof symbolStyle>["kind"]>;

interface StatusSymbolProps {
  kind: StatusKind;
}

export const StatusSymbol = ({ kind }: StatusSymbolProps) => (
  <span aria-hidden className={cn(symbolStyle({ kind }))} />
);
