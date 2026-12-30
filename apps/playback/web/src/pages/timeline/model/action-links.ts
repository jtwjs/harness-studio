import type { DayAction, DayResponse } from "@/shared/api";

import { agentPairsOf } from "./agent-pairs.ts";

export type ActionLink = { from: string; to: string };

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
