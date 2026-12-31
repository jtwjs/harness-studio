import type { DayAction, DayResponse } from "@/shared/api";

export type ActionLink = { from: string; to: string };

/** `at`은 지시의 때, `to`는 그 뒤 같은 작업의 첫 메시지가 부른 행동이다. */
export type InstructionLink = { at: string; to: string };

const isCutBy =
  (from: DayAction, to: DayAction) =>
  ({ work, at }: DayResponse["instructions"][number]) =>
    (work === from.work || work === to.work) &&
    Date.parse(from.startedAt) < Date.parse(at) &&
    Date.parse(at) <= Date.parse(to.startedAt);

/** 에이전트마다 한 메시지에서 같이 부른 행동끼리 묶는다. 행동은 부른 때의 차례로 받는다. */
const messagesByAgent = (actions: DayAction[]): DayAction[][][] =>
  [...Map.groupBy(actions, ({ agent }) => agent).values()].map((own) => [
    ...Map.groupBy(own, ({ message }) => message).values(),
  ]);

const nextLinks = (
  messages: DayAction[][],
  instructions: DayResponse["instructions"],
): ActionLink[] =>
  messages.slice(1).flatMap((together, index) => {
    const from = messages[index]?.at(-1);
    if (!from) return [];

    return together
      .filter(
        (to) =>
          from.delegated !== null || !instructions.some(isCutBy(from, to)),
      )
      .map((to) => ({ from: from.call, to: to.call }));
  });

export const linkActions = ({
  actions,
  instructions,
}: Pick<DayResponse, "actions" | "instructions">): ActionLink[] => {
  const calls = new Set(actions.map(({ call }) => call));
  const agents = messagesByAgent(actions);
  const delegatedLinks = agents
    .flatMap(([first = []]) => first)
    .flatMap(({ call, delegated }) => {
      const by = delegated?.by;

      return by && calls.has(by) ? [{ from: by, to: call }] : [];
    });

  return [
    ...agents.flatMap((messages) => nextLinks(messages, instructions)),
    ...delegatedLinks,
  ];
};

export const linkInstructions = ({
  actions,
  instructions,
}: Pick<DayResponse, "actions" | "instructions">): InstructionLink[] => {
  const ownActions = Map.groupBy(
    actions.filter(({ delegated }) => delegated === null),
    ({ work }) => work,
  );

  return [...Map.groupBy(instructions, ({ work }) => work)].flatMap(
    ([work, asked]) =>
      asked.flatMap(({ at }, index) => {
        const next = asked[index + 1];
        const fromMs = Date.parse(at);
        const untilMs = next ? Date.parse(next.at) : Infinity;
        const answers = (ownActions.get(work) ?? []).filter(({ startedAt }) => {
          const startMs = Date.parse(startedAt);

          return startMs >= fromMs && startMs < untilMs;
        });
        const [firstMessage = []] = messagesByAgent(answers)[0] ?? [];

        return firstMessage.map(({ call }) => ({ at, to: call }));
      }),
  );
};
