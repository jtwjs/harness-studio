import type { ComponentProps, ReactNode } from "react";

import type { Device } from "@/entities/day";
import { useRetryPlace } from "@/shared/model/retry-focus";

import { HOOK_ROW_Y } from "../../model/hook-columns";
import { DRIFTED_TITLE } from "../../model/hook-groups";
import { RULE_ROW_Y } from "../../model/rule-columns";
import { VIOLATED_TITLE } from "../../model/rule-groups";
import { BlockSummary } from "../block-summary";
import { TableSkeleton } from "../table-skeleton";

const FIRST_GROUPS: Record<Device, { title: string; rowY: number }> = {
  hook: { title: DRIFTED_TITLE, rowY: HOOK_ROW_Y },
  rule: { title: VIOLATED_TITLE, rowY: RULE_ROW_Y },
};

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
          <TableSkeleton
            {...FIRST_GROUPS[loading.layout.device]}
            columns={loading.layout.columns}
          />
        </>
      ) : (
        children
      )}
    </section>
  );
};
