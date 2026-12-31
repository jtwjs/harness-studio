import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { SHELL_BLEED, SHELL_EDGE } from "@/widgets/app-shell";

interface DayRowsProps {
  /** 없어도 자리는 남는다. */
  deviceCounts?: ReactNode;
  /** 없어도 자리는 남는다. */
  controls?: ReactNode;
  /** 바닥의 바로 위에 둔다. */
  panel?: ReactNode;
  footer: ReactNode;
  /** 바닥이다. */
  children: ReactNode;
}

export const DayRows = ({
  deviceCounts,
  controls,
  panel,
  footer,
  children,
}: DayRowsProps) => (
  <>
    <div className="flex h-10 items-center justify-end @one-row:justify-start">
      {deviceCounts}
    </div>
    <div className="col-span-full flex h-8 min-w-0 items-center justify-between gap-4 @one-row:col-span-1 @one-row:h-10 @one-row:justify-end">
      {controls}
    </div>
    <div className="col-span-full flex flex-col">
      {panel}
      {children}
    </div>
    <div
      className={cn(
        "col-span-full flex flex-col gap-x-6 border-t border-line bg-surface @one-row:flex-row @one-row:items-center",
        SHELL_BLEED,
        SHELL_EDGE,
      )}
    >
      {footer}
    </div>
  </>
);
