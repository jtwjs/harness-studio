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

const GUESS_WORD = "추정";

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
    note: span && `${formatLength(span.endMs - span.startMs)} ${GUESS_WORD}`,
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

/** 단계를 적거나 이은 행동이다. 단계 밖이거나 모르면 거짓이다. */
export const hasKnownStage = ({ stage }: DayAction): boolean =>
  stage !== "unknown" && stage !== "outside";

const stageBasisFacts = (action: DayAction): Fact[] => {
  if (!hasKnownStage(action)) return [];

  const name = "단계의 근거";
  const source = STAGE_SOURCE_WORDS[action.stageSource];

  return [
    source === null
      ? { name, value: GUESS_WORD }
      : { name, value: source, note: GUESS_WORD },
  ];
};

/** 제목 아래 한 줄이다. */
export const headFacts = (
  day: DayResponse,
  action: DayAction,
): { kind: string; clock: string; run: Fact; stage: string } => ({
  kind: toolWordOf(action.tool),
  clock: clockOf(action),
  run: runFact(day, action),
  stage: STAGE_WORDS[action.stage],
});

/** 그 행동이 어디에 놓였는지다. */
export const placeFacts = (day: DayResponse, action: DayAction): Fact[] => [
  ...untilNextFacts(day.actions, action),
  {
    name: "작업",
    value:
      day.works.find(({ key }) => key === action.work)?.name ?? action.work,
  },
  ...delegatedFacts(day.actions, action),
  ...stageBasisFacts(action),
];
