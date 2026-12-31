import type { Measured } from "@/shared/api";

import { dayAt } from "./format-time.ts";

interface LatestReadDayOptions {
  /** 연 것을 받기 전이면 `undefined`다. */
  measured: Measured | undefined;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
  /** 지금까지 안 가장 늦은 날이다. */
  latestDay: string;
}

/** 서버가 기록을 읽은 가장 늦은 날이다. */
export const latestReadDay = ({
  measured,
  listedDay,
  latestDay,
}: LatestReadDayOptions): string => {
  const readDay = measured ? dayAt(Date.parse(measured.readAt)) : listedDay;

  return [readDay, listedDay].reduce(
    (latest, day) => (day > latest ? day : latest),
    latestDay,
  );
};
