import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { SHELL_BLEED, SHELL_EDGE } from "@/widgets/app-shell";

import { MapPlace } from "../map-place";

interface DayRowsProps {
  /** 없어도 자리는 남는다. */
  deviceCounts?: ReactNode;
  /** 없어도 자리는 남는다. */
  controls?: ReactNode;
  /** 바닥의 바로 위에 둔다. */
  panel?: ReactNode;
  /** 바닥의 아래 줄에서 작은 지도의 앞에 둔다. */
  notes?: ReactNode;
  map?: ReactNode;
  children: ReactNode;
}

export const DayRows = ({
  deviceCounts,
  controls,
  panel,
  notes,
  map,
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
      <div
        className={cn(
          "flex flex-col gap-x-6 border-t border-line bg-surface @one-row:flex-row @one-row:items-center",
          SHELL_BLEED,
          SHELL_EDGE,
        )}
      >
        {notes}
        {map && <MapPlace className="@one-row:ml-auto">{map}</MapPlace>}
      </div>
    </div>
  </>
);
