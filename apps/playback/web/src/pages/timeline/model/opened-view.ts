import type { DayResponse } from "@/shared/api";

import { ALL_WORKS } from "../config/timeline.ts";
import type { TimeSpan } from "../lib/time-scale.ts";
import { outerSpan, spanActions } from "./action-spans.ts";
import { firstView } from "./first-view.ts";
import type { TimelineSearch } from "./timeline-search.ts";

export type OpenedView = {
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
  /** `range`가 있어도 처음의 지금 행동과 굴릴 자리는 이 때로 찾는다. */
  centerMs: number;
  /** 화면에 담을 고른 작업의 처음과 끝이다. 주소가 볼 곳을 정했거나 모든 작업을 골랐으면 `null`이다. */
  range: TimeSpan | null;
};

const workRange = (
  { actions, measured }: Pick<DayResponse, "actions" | "measured">,
  workKey: string,
) => {
  const spans = spanActions(actions, Date.parse(measured.readAt));

  return outerSpan(
    spans.filter((_, index) => actions[index]?.work === workKey),
  );
};

/** 주소에 없는 값은 하루의 기록에서 고른다. */
export const openedView = (
  { works, actions, measured }: DayResponse,
  { work, action, at, span }: TimelineSearch,
): OpenedView => {
  const first = firstView({ works, actions });
  const workKey = work === ALL_WORKS ? null : (work ?? first?.work ?? null);
  const firstInWork =
    workKey === null
      ? first
      : firstView({
          works,
          actions: actions.filter((own) => own.work === workKey),
        });
  const isPlaced =
    at !== undefined || span !== undefined || action !== undefined;
  const selected = actions.find(({ call }) => call === action);

  return {
    workKey,
    centerMs:
      at ??
      (selected && Date.parse(selected.startedAt)) ??
      firstInWork?.centerMs ??
      first?.centerMs ??
      0,
    range:
      isPlaced || workKey === null
        ? null
        : workRange({ actions, measured }, workKey),
  };
};
