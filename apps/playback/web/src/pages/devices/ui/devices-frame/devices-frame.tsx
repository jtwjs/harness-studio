import type { ReactNode } from "react";

import type { PeriodDays } from "@/shared/api";
import { useRetryPlace } from "@/shared/model/retry-focus";

import { BlockSummary } from "../block-summary";

interface DevicesFrameProps {
  /** 받는 중인 기간의 길이다. 주면 뼈대가 본문을 대신한다. */
  loadingDays?: PeriodDays;
  children?: ReactNode;
}

export const DevicesFrame = ({ loadingDays, children }: DevicesFrameProps) => {
  const isLoading = loadingDays !== undefined;
  const retryPlace = useRetryPlace();

  return (
    <section
      ref={isLoading ? undefined : retryPlace}
      tabIndex={-1}
      aria-label="장치의 목록"
      aria-busy={isLoading}
      className="flex min-h-0 flex-1 flex-col gap-4 pb-2 outline-none"
    >
      {isLoading ? (
        <BlockSummary days={loadingDays} received={null} />
      ) : (
        children
      )}
    </section>
  );
};
