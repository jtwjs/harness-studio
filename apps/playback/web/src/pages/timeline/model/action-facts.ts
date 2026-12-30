import {
  formatClockSeconds,
  formatLength,
  STAGE_SOURCE_WORDS,
  STAGE_WORDS,
  toolWordOf,
} from "@/entities/day";
import type { DayAction, DayResponse } from "@/shared/api";

import { spanActions } from "./action-spans.ts";
import { agentPairsOf } from "./agent-pairs.ts";

type Fact = { name: string; value: string; note?: string };

const clockOf = ({ startedAt }: DayAction) =>
  formatClockSeconds(Date.parse(startedAt));

const runFact = (
  { actions, measured }: DayResponse,
  { call, startedAt, endedAt, waitedForUser }: DayAction,
): Fact => {
  const name = "돈 시간";
  if (waitedForUser) return { name, value: "사용자를 기다림" };
  if (endedAt !== null) {
    return {
      name,
      value: formatLength(Date.parse(endedAt) - Date.parse(startedAt)),
    };
  }

  const span = spanActions(actions, Date.parse(measured.readAt)).find(
    (own) => own.call === call,
  );

  return {
    name,
    value: "끝을 모름",
    note: span && `${formatLength(span.endMs - span.startMs)} 추정`,
  };
};

const untilNextFacts = (
  actions: DayAction[],
  { call, endedAt }: DayAction,
): Fact[] => {
  const next = agentPairsOf(actions).find(({ from }) => from.call === call)?.to;
  if (!next || endedAt === null) return [];

  const lengthMs = Date.parse(next.startedAt) - Date.parse(endedAt);

  return [
    { name: "다음 행동까지", value: formatLength(Math.max(0, lengthMs)) },
  ];
};

const delegatedFacts = (
  actions: DayAction[],
  { delegated }: DayAction,
): Fact[] => {
  if (!delegated) return [];

  const name = "맡긴 행동";
  if (delegated.by === null) return [{ name, value: "부른 곳 모름" }];

  const caller = actions.find(({ call }) => call === delegated.by);

  return [
    caller
      ? { name, value: toolWordOf(caller.tool), note: clockOf(caller) }
      : { name, value: "맡긴 행동이 이 날에 없음" },
  ];
};

export const factsOf = (day: DayResponse, action: DayAction): Fact[] => [
  { name: "시각", value: clockOf(action) },
  runFact(day, action),
  ...untilNextFacts(day.actions, action),
  {
    name: "작업",
    value:
      day.works.find(({ key }) => key === action.work)?.name ?? action.work,
  },
  ...delegatedFacts(day.actions, action),
];

export const stageFact = ({
  stage,
  stageSource,
}: DayAction): {
  word: string;
  isGuess: boolean;
  source: string | null;
} => ({
  word: STAGE_WORDS[stage],
  isGuess: stage !== "unknown" && stage !== "outside",
  source: STAGE_SOURCE_WORDS[stageSource],
});
