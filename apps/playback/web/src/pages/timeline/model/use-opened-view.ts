import { useState } from "react";

import type { DayResponse } from "@/shared/api";

import { openedView } from "./opened-view.ts";
import type { TimelineSearch } from "./timeline-search.ts";

/** 주소가 그대로면 하루를 다시 받아도 보던 작업과 때를 지킨다. */
export const useOpenedView = (day: DayResponse, search: TimelineSearch) => {
  const { work, action, at } = search;
  const [kept, setKept] = useState(() => ({
    day,
    work,
    action,
    at,
    view: openedView(day, search),
  }));

  const { workKey } = kept.view;
  const isKept =
    kept.work === work &&
    kept.action === action &&
    kept.at === at &&
    (kept.day === day ||
      workKey === null ||
      day.works.some(({ key }) => key === workKey));
  if (isKept) return kept.view;

  const view = openedView(day, search);
  setKept({ day, work, action, at, view });

  return view;
};
