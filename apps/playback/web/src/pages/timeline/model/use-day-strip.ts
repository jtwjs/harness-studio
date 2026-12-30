import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";

import { activityWords, dayQueries } from "@/entities/day";

import { shiftDay, shortDay } from "./calendar-day.ts";
import { hasEarlierDays, stripDays } from "./strip-days.ts";

/** 화살표를 이만큼 누르지 않으면 멈춘 것으로 본다. */
const MOVE_REST_MS = 300;

interface DayStripOptions {
  project: string;
  /** 연 날이다. */
  day: string;
  today: string;
  /** 띠에 보이는 날의 수다. */
  count: number;
  onDayOpen: (day: string) => void;
}

export const useDayStrip = ({
  project,
  day,
  today,
  count,
  onDayOpen,
}: DayStripOptions) => {
  const [openedDay, setOpenedDay] = useState(day);
  /** 화살표로 옮겼고 아직 열지 않은 날이다. */
  const [movedDay, setMovedDay] = useState<string | null>(null);
  /** 꺾쇠로 옮긴 묶음에 든 날이다. */
  const [browsedDay, setBrowsedDay] = useState<string | null>(null);

  if (openedDay !== day) {
    setOpenedDay(day);
    setMovedDay(null);
    setBrowsedDay(null);
  }

  const selected = movedDay ?? day;
  const days = stripDays({ today, day: browsedDay ?? selected, count });
  const lastShown = shiftDay(days[0] ?? today, count - 1);

  // 수는 띠의 칸이 받고, 여기서는 받은 것을 읽기만 한다.
  const { data } = useQuery({
    ...dayQueries.activity(project, lastShown),
    enabled: false,
  });

  const open = useEffectEvent(onDayOpen);

  useEffect(() => {
    if (movedDay === null) return;

    const rest = setTimeout(() => open(movedDay), MOVE_REST_MS);

    return () => clearTimeout(rest);
  }, [movedDay]);

  const isWithinReach = (next: string) => {
    if (next > today) return false;

    const own = stripDays({ today, day: selected, count });

    return (
      own.includes(next) ||
      next > selected ||
      !data ||
      hasEarlierDays(own, data.firstDay)
    );
  };

  return {
    days,
    lastShown,
    selected,
    canBrowseBack: data !== undefined && hasEarlierDays(days, data.firstDay),
    canBrowseForward: lastShown < today,
    wordsOf: (shown: string) => {
      const counts = days.includes(shown)
        ? data?.days.find((own) => own.day === shown)
        : undefined;

      return counts ? activityWords(counts) : shortDay(shown);
    },
    moveBy: (step: number) => {
      const next = shiftDay(selected, step);
      setBrowsedDay(null);
      if (isWithinReach(next)) setMovedDay(next === day ? null : next);
    },
    browse: (direction: -1 | 1) =>
      setBrowsedDay(shiftDay(lastShown, direction * count)),
    pick: (picked: string) => {
      setMovedDay(null);
      if (picked !== day) onDayOpen(picked);
    },
  };
};
