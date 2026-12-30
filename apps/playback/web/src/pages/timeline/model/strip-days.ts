import { shiftDay } from "./calendar-day.ts";

const CELL_X = 11;
const GAP_X = 3;
/** 꺾쇠 둘과 그 옆의 틈이 차지하는 폭이다. */
const SIDES_X = 50;
const MOST_DAYS = 30;
const WEEK = 7;
const DAY_MS = 24 * 60 * 60_000;
/** 날짜의 글자 하나가 이 수의 칸 안에 있는 다른 글자와 겹친다. */
const LABEL_CELLS = 4;

/** 이웃한 두 칸의 왼쪽 끝 사이다. */
export const DAY_X = CELL_X + GAP_X;

interface StripDaysOptions {
  today: string;
  day: string;
  count: number;
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** `day`가 든 묶음이고 이른 날부터다. 묶음은 `today`에서 `count`일씩 거슬러 끊는다. */
export const stripDays = ({
  today,
  day,
  count,
}: StripDaysOptions): string[] => {
  const passed = Math.max(0, Math.floor(daysBetween(day, today) / count));
  const last = shiftDay(today, -passed * count);

  return Array.from({ length: count }, (_, index) =>
    shiftDay(last, index - count + 1),
  );
};

/** `x`는 띠의 왼쪽 끝에서 잰 px다. */
export const dayIndexAt = (x: number, count: number): number =>
  Math.min(count - 1, Math.max(0, Math.round((x - CELL_X / 2) / DAY_X)));

export const daysInWidth = (width: number): number =>
  Math.min(
    MOST_DAYS,
    Math.max(1, Math.floor((width - SIDES_X + GAP_X) / DAY_X)),
  );

export const widthOfDays = (count: number): number => count * DAY_X - GAP_X;

/** `firstDay`는 셀 수 있는 가장 이른 날이고, 셀 날이 없으면 `null`이다. */
export const hasEarlierDays = (
  [first]: string[],
  firstDay: string | null,
): boolean => first !== undefined && firstDay !== null && firstDay < first;

/** 글자를 쓸 날의 차례다. 고른 날은 늘 쓰고, 그 글자와 겹치는 이레마다의 날은 뺀다. */
export const labelIndexes = (count: number, selected: number): number[] =>
  Array.from({ length: count }, (_, index) => index).filter(
    (index) =>
      index === selected ||
      (index % WEEK === 0 &&
        (selected < 0 || Math.abs(index - selected) >= LABEL_CELLS)),
  );
