import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { dayQueries } from "@/entities/day";
import type { DayResponse } from "@/shared/api";

import { type OpenedView, openedView } from "./opened-view.ts";
import type { TimelineSearch } from "./timeline-search.ts";

interface OpenedViewOptions {
  project: string;
  day: string;
  search: TimelineSearch;
}

type KeptView = Pick<TimelineSearch, "work" | "action" | "at" | "span"> & {
  day: DayResponse;
  view: OpenedView;
};

const isSameDay = (one: DayResponse, other: DayResponse) =>
  one.project === other.project && one.day === other.day;

/**
 * 주소가 그대로면 하루를 다시 받아도 보던 작업과 때와 범위를 지킨다. 하루를 받기 전이거나 행동이 없으면 `null`이다.
 * 하루는 본문이 받고, 여기서는 받은 것을 읽기만 한다.
 */
export const useOpenedView = ({
  project,
  day: openedDay,
  search,
}: OpenedViewOptions): OpenedView | null => {
  const [kept, setKept] = useState<KeptView | null>(null);
  const { data: day } = useQuery({
    ...dayQueries.day(project, openedDay),
    enabled: false,
  });
  if (!day || day.actions.length === 0) return null;

  const { work, action, at, span } = search;
  const isKept =
    kept !== null &&
    kept.work === work &&
    kept.action === action &&
    kept.at === at &&
    kept.span === span &&
    (kept.day === day ||
      (isSameDay(kept.day, day) &&
        (kept.view.workKey === null ||
          day.works.some(({ key }) => key === kept.view.workKey))));
  if (isKept) return kept.view;

  const view = openedView(day, search);
  setKept({ day, work, action, at, span, view });

  return view;
};
