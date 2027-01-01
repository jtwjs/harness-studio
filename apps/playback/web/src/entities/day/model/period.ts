import type { PeriodDays } from "@/shared/api";
import { shiftDay, shortDay } from "./calendar-day.ts";
import { dayAt, formatClock, formatMoment } from "./format-time.ts";

const DAY_MINUTES = 24 * 60;
const SLOT_MINUTES: Record<PeriodDays, number> = {
  1: 30,
  7: 60,
  30: DAY_MINUTES,
};

/** 처음은 들고 끝은 들지 않는다. */
export type PeriodSlot = { startMs: number; endMs: number };

export const periodDays = (lastDay: string, days: PeriodDays): string[] =>
  Array.from({ length: days }, (_, index) =>
    shiftDay(lastDay, index + 1 - days),
  );

export const movePeriod = (
  lastDay: string,
  days: PeriodDays,
  step: 1 | -1,
): string => shiftDay(lastDay, days * step);

/** 기록을 읽은 날을 넘지 않는다. 뒤로 갈 기간이 없으면 `null`이다. */
export const laterPeriod = (
  lastDay: string,
  days: PeriodDays,
  readDay: string,
): string | null => {
  if (lastDay >= readDay) return null;

  const moved = movePeriod(lastDay, days, 1);

  return moved > readDay ? readDay : moved;
};

export const periodWords = (lastDay: string, days: PeriodDays): string =>
  days === 1
    ? shortDay(lastDay)
    : `${shortDay(shiftDay(lastDay, 1 - days))} – ${shortDay(lastDay)}`;

/** 이 컴퓨터의 시간대로 그날 0시에서 `minutes`분 뒤의 시계가 가리키는 때다. */
const clockMs = (day: string, minutes: number): number =>
  new Date(`${day}T00:00:00`).setHours(0, minutes);

/** 서머타임이 바뀌는 날에도 칸의 수는 같다. `slotMinutes`는 하루를 나누어떨어지게 한다. */
export const periodSlots = (
  lastDay: string,
  days: PeriodDays,
  slotMinutes = SLOT_MINUTES[days],
): PeriodSlot[] => {
  const starts = periodDays(lastDay, days).flatMap((day) =>
    Array.from({ length: DAY_MINUTES / slotMinutes }, (_, index) =>
      clockMs(day, index * slotMinutes),
    ),
  );
  const periodEndMs = clockMs(shiftDay(lastDay, 1), 0);

  return starts.map((startMs, index) => ({
    startMs,
    endMs: starts[index + 1] ?? periodEndMs,
  }));
};

/** 칸의 때를 읽는 글이다. */
export const slotWords = (
  { startMs, endMs }: PeriodSlot,
  days: PeriodDays,
): string => {
  if (days === 30) return shortDay(dayAt(startMs));

  const start = days === 1 ? formatClock(startMs) : formatMoment(startMs);

  return `${start} – ${formatClock(endMs)}`;
};

/** `times`는 시간대가 붙은 ISO 글자다. 기간 밖의 때는 세지 않는다. */
export const countInSlots = (
  slots: PeriodSlot[],
  times: string[],
): number[] => {
  // 서머타임으로 건너뛴 칸은 다음 칸과 때가 겹친다. 뒤의 칸 하나에만 센다.
  const slotIndexes = times.map((time) => {
    const atMs = Date.parse(time);

    return slots.findLastIndex(
      ({ startMs, endMs }) => startMs <= atMs && atMs < endMs,
    );
  });

  return slots.map(
    (_, index) => slotIndexes.filter((found) => found === index).length,
  );
};
