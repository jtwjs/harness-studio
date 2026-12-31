import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

interface MapPlaceProps {
  className?: string;
  children: ReactNode;
}

export const MapPlace = ({ className, children }: MapPlaceProps) => (
  <div
    className={cn(
      "w-full min-w-0 py-1.75 @one-row:w-auto @one-row:max-w-140 @one-row:flex-1",
      className,
    )}
  >
    {children}
  </div>
);
