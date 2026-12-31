import { dayAt, formatClock, formatLength, formatMoment } from "@/entities/day";
import type { PeriodWork } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

import type { DeviceCounts } from "./period-bars.ts";

const STATE_WORDS: Record<PeriodWork["state"], string> = {
  running: "도는 중",
  merged: "머지함",
  ended: "끝남",
};

/** 일한 처음과 끝이다. 날이 바뀌었으면 끝에도 날을 쓴다. */
export const workedWords = ({
  startedAt,
  endedAt,
}: Pick<PeriodWork, "startedAt" | "endedAt">): string => {
  const startMs = Date.parse(startedAt);
  const endMs = Date.parse(endedAt);
  const end =
    dayAt(startMs) === dayAt(endMs) ? formatClock(endMs) : formatMoment(endMs);

  return `${formatMoment(startMs)} – ${end}`;
};

export const stateFact = ({ state }: Pick<PeriodWork, "state">) => ({
  words: STATE_WORDS[state],
  isGuess: state === "ended",
});

export const countFacts = ({
  startedAt,
  endedAt,
  instructions,
  actions,
  commits,
}: PeriodWork): string[] => [
  formatLength(Date.parse(endedAt) - Date.parse(startedAt)),
  `지시 ${formatCount(instructions)}`,
  `행동 ${formatCount(actions)}`,
  `커밋 ${formatCount(commits)}`,
];

export const countAgains = ({ runs }: Pick<PeriodWork, "runs">): number =>
  runs.flatMap(({ blocks }) => blocks).filter(({ again }) => again).length;

/** 막힘도 위반도 없을 때의 글이다. 기록이 있는 장치만 말하고, 둘 다 없으면 `null`이다. */
export const calmWords = ({ hook, rule }: DeviceCounts): string | null => {
  if (hook === null) return rule === null ? null : "위반 없음";

  return rule === null ? "막힘 없음" : "막힘과 위반 없음";
};

/** 기간 안에서 마지막으로 일한 날이다. 마지막 행동은 기간의 끝을 넘어 끝날 수 있다. */
export const lastWorkedDay = (
  { endedAt }: Pick<PeriodWork, "endedAt">,
  periodLastDay: string,
): string => {
  const day = dayAt(Date.parse(endedAt));

  return day < periodLastDay ? day : periodLastDay;
};
