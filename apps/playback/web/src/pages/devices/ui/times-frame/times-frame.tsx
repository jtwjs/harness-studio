import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import { SLOT_WORDS, type SlotMinutes } from "../../model/block-bars";

interface TimesFrameProps {
  title: string;
  slotMinutes: SlotMinutes;
  /** 받는 중이면 `null`이다. */
  plot: ReactNode | null;
  className?: string;
}

export const TimesFrame = ({
  title,
  slotMinutes,
  plot,
  className,
}: TimesFrameProps) => (
  <div className={cn("flex min-w-0 flex-col gap-2", className)}>
    <p className="flex h-5 items-center gap-3 text-label">
      <span className="font-medium">{title}</span>
      <span className="text-ink-mute">{SLOT_WORDS[slotMinutes]}</span>
    </p>
    {plot ?? (
      <div className="h-30.5">
        <div className="h-21 rounded-sm bg-line" />
      </div>
    )}
  </div>
);
