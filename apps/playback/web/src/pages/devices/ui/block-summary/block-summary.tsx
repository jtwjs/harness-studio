import type { Device } from "@/entities/day";
import type { PeriodDays, RulesResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";

import { blockBars } from "../../model/block-bars";
import type { DevicesLayout } from "../../model/devices-layout";
import { hookBlocks } from "../../model/hook-blocks";
import { ruleViolations } from "../../model/rule-violations";
import { violationBars } from "../../model/violation-bars";
import { BlockTimes } from "../block-times";
import { JudgedRules } from "../judged-rules";
import { KindLine } from "../kind-line";
import { NextTurns } from "../next-turns";
import { ViolationTimes } from "../violation-times";

interface BlockSummaryProps {
  device: Device;
  days: PeriodDays;
  layout: DevicesLayout;
  /** 받는 중이면 `null`이다. */
  received: {
    /** 기간의 마지막 날이다. */
    day: string;
    list: RulesResponse;
  } | null;
  onDevicePick: (device: Device) => void;
}

export const BlockSummary = ({
  device,
  days,
  layout: { columns, slotMinutes },
  received,
  onDevicePick,
}: BlockSummaryProps) => {
  const { isNarrow } = columns;
  const counts = received && {
    hook: {
      total: hookBlocks(received.list.rows),
      leftOut: received.list.noProjectBlocks,
    },
    rule: {
      total: ruleViolations(received.list, received.day),
      leftOut: received.list.noProjectViolations,
    },
  };

  return (
    <div
      className={cn(
        "flex rounded-lg border border-line bg-surface p-4",
        isNarrow && "flex-col gap-4",
      )}
    >
      <KindLine
        picked={device}
        counts={counts}
        width={isNarrow ? undefined : columns.leadX}
        onPick={onDevicePick}
      />
      {device === "hook" ? (
        <>
          <BlockTimes
            className={isNarrow ? undefined : "flex-1"}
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
            width={isNarrow ? undefined : columns.tailX}
            received={
              received &&
              counts && {
                nextCounts: received.list.nextCounts,
                blocks: counts.hook.total,
              }
            }
          />
        </>
      ) : (
        <>
          <ViolationTimes
            className={isNarrow ? undefined : "flex-1"}
            days={days}
            slotMinutes={slotMinutes}
            received={
              received && {
                bars: violationBars(received.list, {
                  days,
                  day: received.day,
                  slotMinutes,
                }),
                readAt: received.list.measured.readAt,
              }
            }
          />
          <JudgedRules
            rows={received && received.list.rows}
            width={isNarrow ? undefined : columns.tailX}
          />
        </>
      )}
    </div>
  );
};
