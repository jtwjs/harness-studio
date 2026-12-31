import { ChevronLeft, ChevronRight } from "lucide-react";

import type { PeriodDays } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { IconButton } from "@/shared/ui/icon-button";

import { laterPeriod, movePeriod, periodWords } from "../../model/period.ts";

const LENGTHS: { days: PeriodDays; name: string }[] = [
  { days: 30, name: "30일" },
  { days: 7, name: "7일" },
  { days: 1, name: "하루" },
];
const ARROW = "border-transparent text-ink-mute disabled:border-transparent";

interface PeriodPickerProps {
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  /** 서버가 기록을 읽은 날이다. 이 뒤로는 가지 않는다. */
  today: string;
  onDaysPick: (days: PeriodDays) => void;
  onDayOpen: (day: string) => void;
}

export const PeriodPicker = ({
  days,
  day,
  today,
  onDaysPick,
  onDayOpen,
}: PeriodPickerProps) => {
  const later = laterPeriod(day, days, today);

  return (
    <div className="flex items-center gap-6">
      <div className="flex items-center">
        <IconButton
          label="앞 기간"
          className={ARROW}
          onClick={() => onDayOpen(movePeriod(day, days, -1))}
        >
          <ChevronLeft />
        </IconButton>
        <span className="font-mono text-value-small whitespace-nowrap text-ink">
          {periodWords(day, days)}
        </span>
        <IconButton
          label="뒤 기간"
          disabled={later === null}
          className={ARROW}
          onClick={() => later !== null && onDayOpen(later)}
        >
          <ChevronRight />
        </IconButton>
      </div>
      <div role="group" aria-label="기간" className="flex gap-3">
        {LENGTHS.map((length) => (
          <button
            key={length.days}
            type="button"
            aria-pressed={length.days === days}
            className={cn(
              "flex h-6 cursor-pointer items-center border-b-2 px-1 pt-0.5 text-label whitespace-nowrap",
              length.days === days
                ? "border-ink font-semibold text-ink"
                : "border-transparent text-ink-body hover:text-ink",
            )}
            onClick={() => onDaysPick(length.days)}
          >
            {length.name}
          </button>
        ))}
      </div>
    </div>
  );
};
