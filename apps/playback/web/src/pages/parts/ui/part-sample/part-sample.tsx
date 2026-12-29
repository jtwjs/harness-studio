import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

interface PartSampleProps {
  name: string;
  children: ReactNode;
  className?: string;
}

export const PartSample = ({ name, children, className }: PartSampleProps) => (
  <div className={cn("flex min-w-0 flex-col gap-2", className)}>
    <h3 className="text-label text-ink-mute">{name}</h3>
    {children}
  </div>
);
