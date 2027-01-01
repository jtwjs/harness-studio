import {
  DeviceCount,
  NO_COUNT_WORDS,
  PeriodPlot,
  slotWords,
} from "@/entities/day";
import type { PeriodDays } from "@/shared/api";

import {
  type BlockBar,
  blockBarWords,
  CARD_PLOT_SIZE,
  mostCounted,
  type SlotMinutes,
  stackBlocks,
} from "../../model/block-bars";
import { TimesFrame } from "../times-frame";

const TITLE = "훅이 막은 때";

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
          caption={mostCounted(received.bars.map(({ blocks }) => blocks ?? 0))}
          countsOf={stackBlocks}
          wordsOf={(bar) => blockBarWords(bar, days)}
          renderNote={(bar) => <BarNote bar={bar} days={days} />}
        />
      )
    }
  />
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
