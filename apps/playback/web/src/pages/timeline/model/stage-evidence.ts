import { dayAt, formatClock, formatMoment, STAGE_WORDS } from "@/entities/day";
import type { DayAction, WorkStagesResponse } from "@/shared/api";

const HANGUL_START = 0xac00;
const FINALS = 28;

const withObjectMark = (word: string) => {
  const last = word.charCodeAt(word.length - 1);

  return `${word}${(last - HANGUL_START) % FINALS === 0 ? "를" : "을"}`;
};

/** 행동의 단계를 시작했다고 적은 줄로 쓰는 근거다. 행동까지 그런 줄이 없으면 비어 있다. */
export const stageEvidence = (
  starts: WorkStagesResponse["starts"],
  { stage, startedAt }: Pick<DayAction, "stage" | "startedAt">,
): string[] => {
  const actionMs = Date.parse(startedAt);
  const earlier = starts.filter(({ at }) => Date.parse(at) <= actionMs);
  const index = earlier.findLastIndex((start) => start.stage === stage);
  const started = earlier[index];
  if (!started) return [];

  const startMs = Date.parse(started.at);
  const moment =
    dayAt(startMs) === dayAt(actionMs)
      ? formatClock(startMs)
      : formatMoment(startMs);

  return [
    `${moment}에 ${withObjectMark(STAGE_WORDS[started.stage])} 시작했다고 적었다.`,
    ...(index === earlier.length - 1
      ? ["이 행동까지 다른 단계를 적은 기록이 없다."]
      : []),
  ];
};
