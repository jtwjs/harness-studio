import type { DayAction } from "@/shared/api";

/** 같은 에이전트의 이웃한 두 행동이다. 행동은 부른 때의 차례로 받는다. */
export const agentPairsOf = (
  actions: DayAction[],
): { from: DayAction; to: DayAction }[] =>
  [...Map.groupBy(actions, ({ agent }) => agent).values()].flatMap((own) =>
    own.slice(1).flatMap((to, index) => {
      const from = own[index];

      return from ? [{ from, to }] : [];
    }),
  );
