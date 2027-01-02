import type { NoCountKey } from "@/shared/api";

import { NONE_WORDS } from "../../config/none-words";
import { UnreadMark } from "../unread-mark";

interface MissingTotalProps {
  reason: NoCountKey;
}

/** 수의 자리에 0 대신 까닭을 쓴다. */
export const MissingTotal = ({ reason }: MissingTotalProps) =>
  reason === "unreadable" ? (
    <UnreadMark />
  ) : (
    <span
      role={reason === "counting" ? "status" : undefined}
      className="flex min-w-0 items-center gap-2 text-label whitespace-nowrap text-ink-mute"
    >
      <span aria-hidden className="h-2 w-24 rounded-xs bg-base-none" />
      {NONE_WORDS[reason]}
    </span>
  );
