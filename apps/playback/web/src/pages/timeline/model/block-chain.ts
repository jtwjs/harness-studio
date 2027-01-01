import { hookWord } from "@/entities/rule";
import type { DayAction, DayResponse } from "@/shared/api";

type ActionStep = {
  kind:
    | "blocked"
    | "blocked-again"
    | "blocked-other"
    | "passed"
    | "failed"
    | "running";
  action: DayAction;
};
export type ChainStep = ActionStep | { kind: "instruction"; at: string };
export type BlockChain = {
  steps: ChainStep[];
  /** 이어짐이 끝난 뒤 같은 작업에서 그 훅이 막은 수다. */
  later: { hook: string; blocks: number }[];
};

const isBlocked = ({ blocks }: DayAction) => blocks.length > 0;

const stepKind = (
  { call, blocks, failed, endedAt }: DayAction,
  chained: DayAction[],
): ActionStep["kind"] => {
  if (blocks.some(({ again }) => again)) return "blocked-again";
  if (blocks.length > 0) {
    return chained.some(({ nextCall }) => nextCall === call)
      ? "blocked-other"
      : "blocked";
  }
  if (endedAt === null) return "running";

  return failed ? "failed" : "passed";
};

const startOf = (step: ChainStep) =>
  Date.parse(step.kind === "instruction" ? step.at : step.action.startedAt);

const instructionsWithin = (
  instructions: DayResponse["instructions"],
  chained: DayAction[],
): ChainStep[] => {
  const starts = chained.map(({ startedAt }) => Date.parse(startedAt));
  const firstMs = Math.min(...starts);
  const lastMs = Math.max(...starts);

  return instructions
    .filter(({ work, at }) => {
      const atMs = Date.parse(at);

      return work === chained[0]?.work && atMs > firstMs && atMs < lastMs;
    })
    .map(({ at }) => ({ kind: "instruction", at }));
};

export const chainOf = (
  { actions, instructions }: Pick<DayResponse, "actions" | "instructions">,
  call: string,
): BlockChain => {
  const byCall = new Map(actions.map((action) => [action.call, action]));
  const endOf = (action: DayAction): DayAction => {
    const next =
      action.nextCall === null ? undefined : byCall.get(action.nextCall);

    return next ? endOf(next) : action;
  };

  const opened = byCall.get(call);
  if (!opened) return { steps: [], later: [] };

  const end = endOf(opened);
  const chained = actions.filter(
    (action) => action === end || (isBlocked(action) && endOf(action) === end),
  );
  const laterBlocks = actions
    .slice(actions.indexOf(end) + 1)
    .filter(({ work }) => work === opened.work)
    .flatMap(({ blocks }) => blocks);

  return {
    steps: [
      ...chained.map((action) => ({
        kind: stepKind(action, chained),
        action,
      })),
      ...instructionsWithin(instructions, chained),
    ].toSorted((one, other) => startOf(one) - startOf(other)),
    later: [...new Set(opened.blocks.map(({ hook }) => hook))].map((hook) => ({
      hook,
      blocks: laterBlocks.filter((block) => block.hook === hook).length,
    })),
  };
};

const hooksOf = ({ blocks }: DayAction) => [
  ...new Set(blocks.map(({ hook }) => hook)),
];

export const hookNames = (hooks: string[]): string =>
  hooks.map(hookWord).join(" · ");

/** 줄에 이름을 쓸 훅이다. 또 막힘은 훅 하나씩만 막았으면 이름이 없어도 어느 훅인지 안다. */
export const namedHooks = (step: ChainStep, steps: ChainStep[]): string[] => {
  if (step.kind === "blocked-other") return hooksOf(step.action);
  if (step.kind !== "blocked-again") return [];

  const { action } = step;
  const isAmbiguous = steps.some(
    (other) =>
      other.kind !== "instruction" &&
      (other.action === action || other.action.nextCall === action.call) &&
      hooksOf(other.action).length > 1,
  );

  return isAmbiguous
    ? hooksOf({
        ...action,
        blocks: action.blocks.filter(({ again }) => again),
      })
    : [];
};

/** 바로 이어진 두 줄이 같은 훅에 막히고 또 막힌 것이다. */
export const isSameHookAgain = (one: ChainStep, next: ChainStep): boolean =>
  one.kind !== "instruction" &&
  next.kind === "blocked-again" &&
  next.action.blocks.some(
    ({ hook, again }) =>
      again && one.action.blocks.some((block) => block.hook === hook),
  );

/** 이어짐을 끝낸 행동의 바로 앞 막힘이다. 끝 행동은 많아야 하나다. */
export const blockedBeforeEnd = (steps: ChainStep[]): DayAction | undefined => {
  const actions = steps.flatMap((step) =>
    step.kind === "instruction" ? [] : [step.action],
  );
  const end = actions.find((action) => !isBlocked(action));

  return end && actions.findLast(({ nextCall }) => nextCall === end.call);
};

/** 그 작업의 막힌 행동 가운데 몇째인지다. */
export const placeInWork = (
  actions: DayAction[],
  { call, work }: DayAction,
): {
  nth: number;
  total: number;
  previous: DayAction | undefined;
  next: DayAction | undefined;
} => {
  const blocked = actions.filter(
    (action) => action.work === work && isBlocked(action),
  );
  const index = blocked.findIndex((action) => action.call === call);

  return {
    nth: index + 1,
    total: blocked.length,
    previous: index > 0 ? blocked[index - 1] : undefined,
    next: blocked[index + 1],
  };
};
