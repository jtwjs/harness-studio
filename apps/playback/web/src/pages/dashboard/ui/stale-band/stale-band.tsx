import { CircleAlert } from "lucide-react";
import type { Ref } from "react";

import { formatClock } from "@/entities/day";
import { Button } from "@/shared/ui/button";

interface StaleBandProps {
  /** 보이는 값을 받은 때다. */
  receivedMs: number;
  retryRef: Ref<HTMLButtonElement>;
  onRetry: () => void;
}

export const StaleBand = ({
  receivedMs,
  retryRef,
  onRetry,
}: StaleBandProps) => (
  <div
    role="alert"
    className="flex items-center gap-1.5 rounded-xl border border-line bg-surface py-2 pr-2 pl-4"
  >
    <CircleAlert aria-hidden className="size-3.5 shrink-0 text-state-blocked" />
    <p className="min-w-0 flex-1 text-label font-medium text-ink-body">
      {`새 기록을 받지 못했어요. 지금 보이는 값은 ${formatClock(receivedMs)}에 받은 것이에요`}
    </p>
    <Button ref={retryRef} onClick={onRetry}>
      다시 시도
    </Button>
  </div>
);
