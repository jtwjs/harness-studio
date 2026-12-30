import type { DayAction, DayResponse } from "@/shared/api";

import { agentPairsOf } from "./agent-pairs.ts";

export type ActionLink = { from: string; to: string };

/** `at`은 지시의 때, `to`는 그 뒤 같은 작업의 첫 행동이다. */
export type InstructionLink = { at: string; to: string };

const isCutBy =
  (from: DayAction, to: DayAction) =>
  ({ work, at }: DayResponse["instructions"][number]) =>
    (work === from.work || work === to.work) &&
    Date.parse(from.startedAt) < Date.parse(at) &&
    Date.parse(at) <= Date.parse(to.startedAt);

const delegatedLinks = (actions: DayAction[]): ActionLink[] => {
  const calls = new Set(actions.map(({ call }) => call));
  const firstActions = new Map(
    actions.toReversed().map((action) => [action.agent, action]),
  );

  return [...firstActions.values()].flatMap(({ call, delegated }) => {
    const by = delegated?.by;

    return by && calls.has(by) ? [{ from: by, to: call }] : [];
  });
};

export const linkActions = ({
  actions,
  instructions,
}: Pick<DayResponse, "actions" | "instructions">): ActionLink[] => [
  ...agentPairsOf(actions)
    .filter(
      ({ from, to }) =>
        from.delegated !== null || !instructions.some(isCutBy(from, to)),
    )
    .map(({ from, to }) => ({ from: from.call, to: to.call })),
  ...delegatedLinks(actions),
];

export const linkInstructions = ({
  actions,
  instructions,
}: Pick<DayResponse, "actions" | "instructions">): InstructionLink[] => {
  const ownActions = Map.groupBy(
    actions
      .filter(({ delegated }) => delegated === null)
      .map(({ call, work, startedAt }) => ({
        call,
        work,
        startMs: Date.parse(startedAt),
      })),
    ({ work }) => work,
  );

  return [...Map.groupBy(instructions, ({ work }) => work)].flatMap(
    ([work, asked]) =>
      asked.flatMap(({ at }, index) => {
        const next = asked[index + 1];
        const fromMs = Date.parse(at);
        const untilMs = next ? Date.parse(next.at) : Infinity;
        const first = ownActions
          .get(work)
          ?.find(({ startMs }) => startMs >= fromMs);

        return first && first.startMs < untilMs ? [{ at, to: first.call }] : [];
      }),
  );
};
