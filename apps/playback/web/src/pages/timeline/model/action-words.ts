import { formatClock, formatLength, toolWordOf } from "@/entities/day";
import type { DayAction } from "@/shared/api";

import { AGAIN_WORD } from "../config/timeline.ts";
import type { ActionSpan } from "./action-spans";

export type ActionWords = {
  title: string;
  clock: string;
  run: string;
  /** 막은 훅마다 하나다. */
  blocks: string[];
};

const runWords = (
  { waitedForUser }: DayAction,
  { startMs, runEndMs }: ActionSpan,
) => {
  if (waitedForUser) return "사용자를 기다림";

  return runEndMs === null
    ? "결과 없음"
    : `돈 시간 ${formatLength(runEndMs - startMs)}`;
};

export const actionTitle = ({ tool, targetName }: DayAction): string =>
  [toolWordOf(tool), targetName].filter((word) => word !== null).join(" ");

export const actionWords = (
  action: DayAction,
  span: ActionSpan,
): ActionWords => ({
  title: actionTitle(action),
  clock: formatClock(span.startMs),
  run: runWords(action, span),
  blocks: [...Map.groupBy(action.blocks, ({ hook }) => hook)].map(
    ([hook, blocks]) =>
      markWords({
        hook,
        isAgain: blocks.some(({ again }) => again),
        count: blocks.length,
      }),
  ),
});

/** 이름이 빈 글자면 어느 훅인지 모르는 것이다. */
export const hookWord = (hook: string) => (hook === "" ? "훅 모름" : hook);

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
    hookWord(hook),
    isAgain ? AGAIN_WORD : "막힘",
    ...(count > 1 ? [`${count}번`] : []),
  ].join(" ");
