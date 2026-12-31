import type { ReactNode, Ref } from "react";

import { formatMoment } from "@/entities/day";
import { LinkButton } from "@/shared/ui/link-button";

interface RefetchNoteProps {
  isLoading: boolean;
  /** 다시 받다 실패했으면 보이는 값을 받은 때다. 아니면 `null`이다. */
  staleMs: number | null;
  retryRef: Ref<HTMLButtonElement>;
  /** 앞에 둘 글이다. */
  children?: ReactNode;
  onRetry: () => void;
}

export const RefetchNote = ({
  isLoading,
  staleMs,
  retryRef,
  children,
  onRetry,
}: RefetchNoteProps) => (
  <div
    role="status"
    className="flex shrink-0 items-center gap-2 text-label text-ink-mute not-empty:h-8"
  >
    {children}
    {isLoading && <span>받는 중</span>}
    {staleMs !== null && (
      <>
        <span>{`마지막 ${formatMoment(staleMs)}`}</span>
        <LinkButton ref={retryRef} onClick={onRetry}>
          다시 시도
        </LinkButton>
      </>
    )}
  </div>
);
