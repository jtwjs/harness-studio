import {
  DeviceCount,
  NO_COUNT_WORDS,
  PeriodPlot,
  slotWords,
} from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

import {
  CARD_PLOT_SIZE,
  mostCounted,
  type SlotMinutes,
} from "../../model/block-bars";
import {
  isJudged,
  stackViolations,
  type ViolationBar,
  violationBarWords,
} from "../../model/violation-bars";
import { TimesFrame } from "../times-frame";

const TITLE = "규칙을 위반한 때";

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

export const ViolationTimes = ({
  days,
  slotMinutes,
  received,
  className,
}: ViolationTimesProps) => (
  <TimesFrame
    title={TITLE}
    slotMinutes={slotMinutes}
    className={className}
    plot={
      received && (
        <PeriodPlot
          key={slotMinutes}
          label={TITLE}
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
