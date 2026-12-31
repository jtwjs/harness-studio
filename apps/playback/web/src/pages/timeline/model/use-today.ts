import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { dayAt, dayQueries } from "@/entities/day";

interface TodayOptions {
  project: string;
  /** 연 날이다. */
  day: string;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

/**
 * 서버가 기록을 읽은 가장 늦은 날이다. 다른 날을 받는 동안에도 앞날로 돌아가지 않는다.
 * 하루는 본문이 받고, 여기서는 받은 것을 읽기만 한다.
 */
export const useToday = ({ project, day, listedDay }: TodayOptions): string => {
  const [latestDay, setLatestDay] = useState(listedDay);
  const { data } = useQuery({
    ...dayQueries.day(project, day),
    enabled: false,
  });

  const readDay = data ? dayAt(Date.parse(data.measured.readAt)) : listedDay;
  const receivedDay = readDay > listedDay ? readDay : listedDay;
  if (receivedDay <= latestDay) return latestDay;

  setLatestDay(receivedDay);

  return receivedDay;
};
