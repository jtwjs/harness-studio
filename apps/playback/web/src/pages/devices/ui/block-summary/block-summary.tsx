import type { PeriodDays, RulesResponse } from "@/shared/api";
import { useIsWideWindow } from "@/shared/model/wide-window";

import { blockBars, slotMinutesOf } from "../../model/block-bars";
import { hookBlocks } from "../../model/hook-blocks";
import { BlockTimes } from "../block-times";
import { KindLine } from "../kind-line";
import { NextTurns } from "../next-turns";

interface BlockSummaryProps {
  days: PeriodDays;
  /** 받는 중이면 `null`이다. */
  received: {
    /** 기간의 마지막 날이다. */
    day: string;
    list: RulesResponse;
  } | null;
}

export const BlockSummary = ({ days, received }: BlockSummaryProps) => {
  const isWide = useIsWideWindow();
  const slotMinutes = slotMinutesOf(days, { isNarrow: !isWide });
  const blocks = received && hookBlocks(received.list.rows);

  return (
    <div className="flex flex-col gap-x-6 gap-y-4 rounded-lg border border-line bg-surface p-4 wide:flex-row wide:flex-wrap">
      <KindLine blocks={blocks} />
      <BlockTimes
        days={days}
        slotMinutes={slotMinutes}
        received={
          received && {
            bars: blockBars(received.list, {
              days,
              day: received.day,
              slotMinutes,
            }),
            readAt: received.list.measured.readAt,
          }
        }
      />
      <NextTurns
        received={
          received &&
          blocks && {
            nextCounts: received.list.nextCounts,
            blocks,
            noProjectBlocks: received.list.noProjectBlocks,
          }
        }
      />
    </div>
  );
};
