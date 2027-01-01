import type { ComponentProps, ReactNode } from "react";

import { useRetryPlace } from "@/shared/model/retry-focus";

import { BlockSummary } from "../block-summary";
import { HookTableSkeleton } from "../hook-table-skeleton";

interface DevicesFrameProps {
  /** 받는 중인 것이다. 주면 뼈대가 본문을 대신한다. */
  loading?: Omit<ComponentProps<typeof BlockSummary>, "received">;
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
          {loading.device === "hook" && (
            <HookTableSkeleton columns={loading.layout.columns} />
          )}
        </>
      ) : (
        children
      )}
    </section>
  );
};
