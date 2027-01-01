import {
  type Device,
  DeviceCount,
  NO_COUNT_WORDS,
  PeriodPlot,
  slotWords,
} from "@/entities/day";
import type { PeriodDays, RuleRow, RulesResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

import {
  blockBars,
  CARD_PLOT_SIZE,
  mostCounted,
  type SlotMinutes,
} from "../../model/block-bars";
import type { DevicesLayout } from "../../model/devices-layout";
import { hookBlocks } from "../../model/hook-blocks";
import { judgedRules } from "../../model/rule-groups";
import { ruleViolations } from "../../model/rule-violations";
import {
  isJudged,
  stackViolations,
  type ViolationBar,
  violationBars,
  violationBarWords,
} from "../../model/violation-bars";
import { BlockTimes } from "../block-times";
import { KindLine } from "../kind-line";
import { NextTurns } from "../next-turns";
import { TailCounts } from "../tail-counts";
import { TimesFrame } from "../times-frame";

interface BlockSummaryProps {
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
  days,
  layout: { device, columns, slotMinutes },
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

const VIOLATION_TIMES = "규칙을 위반한 때";

interface ViolationTimesProps {
  days: PeriodDays;
  slotMinutes: SlotMinutes;
  /** 받는 중이면 `null`이다. */
  received: {
    bars: ViolationBar[];
    /** 기록을 읽은 때다. */
    readAt: string;
  } | null;
  className?: string;
}

const ViolationTimes = ({
  days,
  slotMinutes,
  received,
  className,
}: ViolationTimesProps) => (
  <TimesFrame
    title={VIOLATION_TIMES}
    slotMinutes={slotMinutes}
    className={className}
    plot={
      received && (
        <PeriodPlot
          key={slotMinutes}
          label={VIOLATION_TIMES}
          bars={received.bars}
          days={days}
          readAt={received.readAt}
          size={CARD_PLOT_SIZE}
          caption={mostCounted(
            received.bars.map(({ counts }) => counts?.violated ?? 0),
          )}
          countsOf={stackViolations}
          isMarked={isJudged}
          wordsOf={(bar) => violationBarWords(bar, days)}
          renderNote={(bar) => <BarNote bar={bar} days={days} />}
        />
      )
    }
  />
);

interface BarNoteProps {
  bar: ViolationBar;
  days: PeriodDays;
}

const BarNote = ({ bar, days }: BarNoteProps) => (
  <div className="flex min-w-40 flex-col gap-1">
    <p className="font-mono text-value-small font-semibold text-ink">
      {slotWords(bar, days)}
    </p>
    {bar.counts === null ? (
      <p>{NO_COUNT_WORDS["no-record"]}</p>
    ) : (
      <>
        <DeviceCount
          device="rule"
          count={bar.counts.violated}
          className="h-5 *:last:ml-auto"
        />
        <p className="flex h-5 items-center justify-between text-label text-ink-body">
          판정
          <span className="font-mono text-value-small text-ink">
            {formatCount(bar.counts.judged)}
          </span>
        </p>
      </>
    )}
  </div>
);

interface JudgedRulesProps {
  /** 받는 중이면 `null`이다. */
  rows: RuleRow[] | null;
  /** 그래프의 오른쪽에 설 때의 폭(px)이다. 그래프 아래에 쌓으면 없다. */
  width?: number;
}

const JudgedRules = ({ rows, width }: JudgedRulesProps) => {
  const counted = rows && judgedRules(rows);

  return (
    <TailCounts
      title="판정된 규칙"
      note={
        counted
          ? `${formatCount(counted.judged)}/${formatCount(counted.total)}`
          : undefined
      }
      items={counted && counted.groups}
      width={width}
    />
  );
};
