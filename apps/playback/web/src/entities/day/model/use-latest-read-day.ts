import { useState } from "react";

import type { Measured } from "@/shared/api";

import { latestReadDay } from "./latest-read-day.ts";

interface LatestReadDayOptions {
  /** 연 것을 받기 전이면 `undefined`다. */
  measured: Measured | undefined;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

/** 다른 것을 받는 동안에도 앞날로 돌아가지 않는다. */
export const useLatestReadDay = ({
  measured,
  listedDay,
}: LatestReadDayOptions): string => {
  const [latestDay, setLatestDay] = useState(listedDay);

  const today = latestReadDay({ measured, listedDay, latestDay });
  if (today !== latestDay) setLatestDay(today);

  return today;
};
