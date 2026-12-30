import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, type MouseEvent, useState } from "react";

import { type ActivityLevel, activityLevel, dayQueries } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
import { useElementWidth } from "@/shared/model/element-width";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { IconButton } from "@/shared/ui/icon-button";
import { LinkButton } from "@/shared/ui/link-button";
import { Tooltip } from "@/shared/ui/tooltip";

import { shortDay } from "../../model/calendar-day";
import {
  DAY_X,
  dayIndexAt,
  daysInWidth,
  labelIndexes,
  widthOfDays,
} from "../../model/strip-days";
import { useDayStrip } from "../../model/use-day-strip";

const BARE_BUTTON =
  "row-start-1 size-6 border-transparent text-ink-mute disabled:border-transparent";

const ARROW_STEPS: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

const WAITING_CELL = "border border-line-strong";
const LEVEL_CELLS: Record<ActivityLevel, string> = {
  none: "border border-dashed border-ink-faint",
  counting: WAITING_CELL,
  0: "border border-line-control",
  1: "bg-day-1",
  2: "bg-day-2",
  3: "bg-day-3",
  4: "bg-ink",
};

interface DayStripProps {
  project: string;
  day: string;
  today: string;
  /** 고른 작업이 여러 날에 걸치면 그 날들이다. */
  workDays: string[];
  onDayOpen: (day: string) => void;
}

export const DayStrip = ({
  project,
  day,
  today,
  workDays,
  onDayOpen,
}: DayStripProps) => {
  const [isKeyed, setIsKeyed] = useState(false);
  const { width, measure } = useElementWidth();
  const count = daysInWidth(width ?? Infinity);
  const strip = useDayStrip({ project, day, today, count, onDayOpen });
  const { days, lastShown, selected } = strip;
  const selectedIndex = days.indexOf(selected);
  const wordsOf = (shown: string) =>
    workDays.includes(shown)
      ? `${strip.wordsOf(shown)} · 고른 작업의 날`
      : strip.wordsOf(shown);

  const pressKey = (event: KeyboardEvent) => {
    const step = ARROW_STEPS[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return;

    event.preventDefault();
    setIsKeyed(true);
    strip.moveBy(step);
  };
  const pressAt = ({ clientX, currentTarget }: MouseEvent) => {
    const { left } = currentTarget.getBoundingClientRect();
    const picked = days[dayIndexAt(clientX - left, count)];
    if (picked) strip.pick(picked);
  };

  return (
    <div
      ref={measure}
      className="grid min-h-10 grid-cols-[auto_auto_auto] content-start justify-start gap-x-px"
    >
      {width !== null && (
        <>
          <IconButton
            label={`앞의 ${count}일`}
            disabled={!strip.canBrowseBack}
            onClick={() => strip.browse(-1)}
            className={BARE_BUTTON}
          >
            <ChevronLeft />
          </IconButton>
          <div
            role="slider"
            tabIndex={0}
            aria-label="날짜"
            aria-valuemin={0}
            aria-valuemax={count - 1}
            aria-valuenow={Math.max(0, selectedIndex)}
            aria-valuetext={wordsOf(selected)}
            className="relative col-start-2 row-start-1 flex h-6 cursor-pointer rounded-sm"
            style={{ width: widthOfDays(count) }}
            onFocus={({ currentTarget }) =>
              setIsKeyed(currentTarget.matches(":focus-visible"))
            }
            onBlur={() => setIsKeyed(false)}
            onPointerDown={() => setIsKeyed(false)}
            onKeyDown={pressKey}
            onClick={pressAt}
          >
            {days.map((shown) => (
              <Tooltip key={shown} side="top" content={wordsOf(shown)}>
                <span className="group relative flex h-6 w-3.5 shrink-0 items-center">
                  <span className="h-3.5 w-2.75 rounded-xs outline-ink group-hover:outline-1" />
                  {workDays.includes(shown) && (
                    <span className="absolute -bottom-0.75 left-0 flex w-2.75 justify-center">
                      <span className="size-1 rounded-full bg-accent-ink" />
                    </span>
                  )}
                </span>
              </Tooltip>
            ))}
            {labelIndexes(count, selectedIndex).map((index) => (
              <span
                key={index}
                className={cn(
                  "absolute top-full w-2.75 font-mono text-value-small whitespace-nowrap text-ink-mute",
                  index > 0 && "flex justify-center",
                  index === selectedIndex && "font-semibold text-ink",
                )}
                style={{ left: index * DAY_X }}
              >
                {shortDay(days[index] ?? "")}
              </span>
            ))}
            {selectedIndex >= 0 && (
              <Tooltip side="top" open={isKeyed} content={wordsOf(selected)}>
                <span
                  className="pointer-events-none absolute top-0.75 -ml-0.5 h-4.5 w-3.75 rounded-md border-2 border-accent-ink"
                  style={{ left: selectedIndex * DAY_X }}
                />
              </Tooltip>
            )}
          </div>
          <IconButton
            label={`뒤의 ${count}일`}
            disabled={!strip.canBrowseForward}
            onClick={() => strip.browse(1)}
            className={cn(BARE_BUTTON, "col-start-3")}
          >
            <ChevronRight />
          </IconButton>
          <AsyncBoundary
            key={`${project} ${lastShown}`}
            pendingFallback={<Cells days={days} />}
            rejectedFallback={({ reset }) => (
              <>
                <Cells days={days} />
                <div
                  role="status"
                  className="col-span-full row-start-2 flex items-center gap-1 pt-4 text-label text-ink-mute"
                >
                  <span>날마다의 수를 받지 못했다</span>
                  <LinkButton onClick={reset}>다시 시도</LinkButton>
                </div>
              </>
            )}
          >
            <CountedCells project={project} lastDay={lastShown} days={days} />
          </AsyncBoundary>
        </>
      )}
    </div>
  );
};

interface CountedCellsProps {
  project: string;
  lastDay: string;
  days: string[];
}

const CountedCells = ({ project, lastDay, days }: CountedCellsProps) => {
  const { data } = useSuspenseQuery(dayQueries.activity(project, lastDay));
  const shown = data.days.filter(({ day }) => days.includes(day));
  const counts = shown.map(({ actions }) => actions);

  return (
    <Cells
      days={days}
      levels={
        new Map(
          shown.map(({ day, actions }) => [
            day,
            activityLevel(actions, counts),
          ]),
        )
      }
    />
  );
};

interface CellsProps {
  days: string[];
  /** 수를 받기 전이거나 받지 못했으면 없다. */
  levels?: ReadonlyMap<string, ActivityLevel>;
}

const Cells = ({ days, levels }: CellsProps) => (
  <div
    aria-hidden
    className="col-start-2 row-start-1 flex h-6 items-center gap-0.75"
  >
    {days.map((day) => {
      const level = levels?.get(day);

      return (
        <span
          key={day}
          className={cn(
            "h-3.5 w-2.75 shrink-0 rounded-xs",
            level === undefined ? WAITING_CELL : LEVEL_CELLS[level],
          )}
        />
      );
    })}
  </div>
);
