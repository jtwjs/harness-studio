import type { ReactNode } from "react";

import type { PeriodDays } from "@/shared/api";
import { useRetryPlace } from "@/shared/model/retry-focus";

import { BlockSummary } from "../block-summary";
import { HookTableSkeleton } from "../hook-table-skeleton";

interface DevicesFrameProps {
  /** 받는 중인 것이다. 주면 뼈대가 본문을 대신한다. */
  loading?: {
    days: PeriodDays;
    /** 표에 막은 프로젝트의 칸이 있다. */
    hasProjects: boolean;
    /** 받고 나면 상세 칸이 열린다. */
    isDetailOpen: boolean;
  };
  children?: ReactNode;
}

export const DevicesFrame = ({ loading, children }: DevicesFrameProps) => {
  const isLoading = loading !== undefined;
  const retryPlace = useRetryPlace();

  return (
    <section
      ref={isLoading ? undefined : retryPlace}
      tabIndex={-1}
      aria-label="장치의 목록"
      aria-busy={isLoading}
      className="flex min-h-0 flex-1 flex-col gap-4 pb-2 outline-none"
    >
      {loading ? (
        <>
          <BlockSummary {...loading} received={null} />
          <HookTableSkeleton hasProjects={loading.hasProjects} />
        </>
      ) : (
        children
      )}
    </section>
  );
};
