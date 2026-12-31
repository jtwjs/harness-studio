import type { DayCount } from "@/shared/api";

const SHOWN_DAYS = 30;

/** 기록이 시작되기 전의 날은 `null`이다. 서버는 기록의 첫날부터 오늘까지를 빠짐없이 준다. */
export const trendDays = (daily: DayCount[]): (DayCount | null)[] => [
  ...Array.from({ length: SHOWN_DAYS - daily.length }, () => null),
  ...daily,
];
