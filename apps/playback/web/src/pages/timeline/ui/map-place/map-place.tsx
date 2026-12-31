import type { ReactNode } from "react";

export const MapPlace = ({ children }: { children: ReactNode }) => (
  <div className="w-full min-w-0 py-1.75 @one-row:ml-auto @one-row:w-auto @one-row:max-w-140 @one-row:flex-1">
    {children}
  </div>
);
