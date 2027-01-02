import { CircleAlert } from "lucide-react";

import { NO_COUNT_WORDS } from "@/entities/day";
import type { NoCountKey } from "@/shared/api";

interface MissingTotalProps {
  reason: NoCountKey;
}

/** 수의 자리에 0 대신 까닭을 쓴다. */
export const MissingTotal = ({ reason }: MissingTotalProps) =>
  reason === "unreadable" ? (
    <span className="flex items-center gap-1.5 text-label font-medium text-ink-body">
      <CircleAlert
        aria-hidden
        className="size-3.5 shrink-0 text-state-blocked"
      />
      못 읽음
    </span>
  ) : (
    <span
      role={reason === "counting" ? "status" : undefined}
      className="flex min-w-0 items-center gap-2 text-label whitespace-nowrap text-ink-mute"
    >
      <span aria-hidden className="h-2 w-24 rounded-xs bg-base-none" />
      {NO_COUNT_WORDS[reason]}
    </span>
  );
