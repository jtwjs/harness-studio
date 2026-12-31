import { useState } from "react";

import type { Measured } from "@/shared/api";

import { dayAt } from "./format-time.ts";

interface ReadDayOptions {
  /** 연 것을 받기 전이면 `undefined`다. */
  measured: Measured | undefined;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

/** 서버가 기록을 읽은 가장 늦은 날이다. 다른 것을 받는 동안에도 앞날로 돌아가지 않는다. */
export const useReadDay = ({ measured, listedDay }: ReadDayOptions): string => {
  const [latestDay, setLatestDay] = useState(listedDay);

  const readDay = measured ? dayAt(Date.parse(measured.readAt)) : listedDay;
  const receivedDay = readDay > listedDay ? readDay : listedDay;
  if (receivedDay <= latestDay) return latestDay;

  setLatestDay(receivedDay);

  return receivedDay;
};
