import {
  DeviceCount,
  NO_COUNT_WORDS,
  PeriodPlot,
  slotWords,
} from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { cn } from "@/shared/lib/cn";

import {
  type BlockBar,
  blockBarWords,
  mostBlocked,
  SLOT_WORDS,
  type SlotMinutes,
  stackBlocks,
} from "../../model/block-bars";

const TITLE = "훅이 막은 때";
/** 바닥 위에서 막대가 쓰지 않는 자리에 가장 많은 수를 적는다. */
const PLOT_SIZE = { height: 102, floorY: 84, barY: 68 };

interface BlockTimesProps {
  days: PeriodDays;
  slotMinutes: SlotMinutes;
  /** 받는 중이면 `null`이다. */
  received: {
    bars: BlockBar[];
    /** 기록을 읽은 때다. */
    readAt: string;
  } | null;
  className?: string;
}

export const BlockTimes = ({
  days,
  slotMinutes,
  received,
  className,
}: BlockTimesProps) => (
  <div className={cn("flex min-w-0 flex-col gap-2", className)}>
    <p className="flex h-5 items-center gap-3 text-label">
      <span className="font-medium">{TITLE}</span>
      <span className="text-ink-mute">{SLOT_WORDS[slotMinutes]}</span>
    </p>
    {received ? (
      <PeriodPlot
        key={slotMinutes}
        label={TITLE}
        bars={received.bars}
        days={days}
        readAt={received.readAt}
        size={PLOT_SIZE}
        caption={mostBlocked(received.bars)}
        countsOf={stackBlocks}
        wordsOf={(bar) => blockBarWords(bar, days)}
        renderNote={(bar) => <BarNote bar={bar} days={days} />}
      />
    ) : (
      <div className="h-30.5">
        <div className="h-21 rounded-sm bg-line" />
      </div>
    )}
  </div>
);

interface BarNoteProps {
  bar: BlockBar;
  days: PeriodDays;
}

const BarNote = ({ bar, days }: BarNoteProps) => (
  <div className="flex min-w-40 flex-col gap-1">
    <p className="font-mono text-value-small font-semibold text-ink">
      {slotWords(bar, days)}
    </p>
    {bar.blocks === null ? (
      <p>{NO_COUNT_WORDS["no-record"]}</p>
    ) : (
      <DeviceCount
        device="hook"
        count={bar.blocks}
        className="h-5 *:last:ml-auto"
      />
    )}
  </div>
);
