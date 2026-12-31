import { DeviceCount, PeriodPlot, slotWords } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { cn } from "@/shared/lib/cn";

import { DEVICES, NO_RECORD } from "../../config/devices";
import { WIDE_NAME_COLUMN } from "../../config/name-column";
import { barWords, SLOT_WORDS, unknownWorkWords } from "../../model/bar-words";
import {
  hasNoRecord,
  type PeriodBar,
  stackCounts,
  totalOf,
} from "../../model/period-bars";

const PLOT_SIZE = { height: 72, floorY: 70, barY: 70 };

interface PeriodChartProps {
  bars: PeriodBar[];
  days: PeriodDays;
  /** 기록을 읽은 때다. 이 뒤는 아직 오지 않은 때다. */
  readAt: string;
}

export const PeriodChart = ({ bars, days, readAt }: PeriodChartProps) => (
  <div className="flex flex-col gap-x-6 rounded-lg border border-line bg-surface px-4 py-3 wide:flex-row">
    <div
      role="group"
      aria-label="기간의 수"
      className={cn(
        "flex shrink-0 gap-4 wide:flex-col wide:gap-0",
        WIDE_NAME_COLUMN,
      )}
    >
      {DEVICES.map((device) => (
        <DeviceCount
          key={device}
          device={device}
          count={totalOf(bars, device)}
        />
      ))}
    </div>
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex h-6 items-center gap-3 text-label">
        <span className="font-medium">막히거나 위반한 때</span>
        <span className="text-ink-mute">{SLOT_WORDS[days]}</span>
      </div>
      <PeriodPlot
        label="막히거나 위반한 때"
        bars={bars}
        days={days}
        readAt={readAt}
        size={PLOT_SIZE}
        countsOf={stackCounts}
        wordsOf={(bar) => barWords(bar, days)}
        renderNote={(bar) => <BarNote bar={bar} days={days} />}
      />
    </div>
  </div>
);

interface BarNoteProps {
  bar: PeriodBar;
  days: PeriodDays;
}

const BarNote = ({ bar, days }: BarNoteProps) => (
  <div className="flex min-w-40 flex-col gap-1">
    <p className="font-mono text-value-small font-semibold text-ink">
      {slotWords(bar, days)}
    </p>
    {hasNoRecord(bar) ? (
      <p>{NO_RECORD}</p>
    ) : (
      DEVICES.map((device) => (
        <DeviceCount
          key={device}
          device={device}
          count={bar[device]}
          className="h-5 *:last:ml-auto"
        />
      ))
    )}
    {bar.unknownWork > 0 && <p>{unknownWorkWords(bar.unknownWork)}</p>}
  </div>
);
