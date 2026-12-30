import type { ReactNode, Ref } from "react";

import { type LaneStack, stackLanes } from "../../lib/lane-stack";
import { type LaneCounts, STAGE_LANES } from "../../model/stage-lanes";
import { LaneColumn } from "../lane-column";

const EMPTY_STACK = stackLanes(STAGE_LANES.map(() => 1));

interface StageLanesProps {
  stack?: LaneStack;
  counts?: LaneCounts | null;
  isLoading?: boolean;
  /** 위아래로 구르는 자리다. */
  scrollerRef?: Ref<HTMLDivElement>;
  ruler?: ReactNode;
  children?: ReactNode;
}

export const StageLanes = ({
  stack = EMPTY_STACK,
  counts = null,
  isLoading,
  scrollerRef,
  ruler,
  children,
}: StageLanesProps) => (
  <section
    aria-label="타임라인"
    aria-busy={isLoading}
    className="col-span-full -mx-4 -mb-3 flex min-h-80 flex-1 basis-0 flex-col border-t border-line bg-surface contain-size wide:-mx-6"
  >
    <div className="flex h-7 shrink-0 border-b border-line">
      <div className="flex w-28 shrink-0 items-center border-r border-line px-2 text-label font-medium text-ink-body wide:w-38 wide:px-4">
        {counts?.stages.design && "단계는 추정"}
      </div>
      <div className="relative min-w-0 flex-1 overflow-clip">{ruler}</div>
    </div>
    <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto">
      <div className="flex min-h-full">
        <LaneColumn
          instruction={stack.instruction}
          lanes={stack.lanes}
          counts={counts}
          isLoading={isLoading}
        />
        <div
          className="relative min-w-0 flex-1"
          style={{ minHeight: stack.heightY }}
        >
          {children}
        </div>
      </div>
    </div>
  </section>
);
