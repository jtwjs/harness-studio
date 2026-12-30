import { formatClock, formatLength, toolWordOf } from "@/entities/day";
import type { DayAction } from "@/shared/api";

import type { ActionSpan } from "./action-spans";

export type ActionWords = { title: string; clock: string; run: string };

const runWords = (
  { waitedForUser }: DayAction,
  { startMs, runEndMs }: ActionSpan,
) => {
  if (waitedForUser) return "사용자를 기다림";

  return runEndMs === null
    ? "결과 없음"
    : `돈 시간 ${formatLength(runEndMs - startMs)}`;
};

export const actionWords = (
  action: DayAction,
  span: ActionSpan,
): ActionWords => ({
  title: [toolWordOf(action.tool), action.targetName]
    .filter((word) => word !== null)
    .join(" "),
  clock: formatClock(span.startMs),
  run: runWords(action, span),
});

export const markWords = ({
  hook,
  isAgain,
  count,
}: {
  hook: string;
  isAgain: boolean;
  count: number;
}): string =>
  [
    hook === "" ? "훅 모름" : hook,
    isAgain ? "또 막힘" : "막힘",
    ...(count > 1 ? [`${count}번`] : []),
  ].join(" ");
