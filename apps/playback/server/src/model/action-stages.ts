import type { DayAction, StageKey } from "../contract.ts";
import type { HookLine } from "../sources/hook-log.ts";
import { createRootOf } from "./works.ts";

type Call = Pick<DayAction, "call" | "delegated"> & { session: string };
type StageLine = Pick<HookLine, "call" | "stage" | "stageBy" | "atMs">;
type Stage = DayAction["stage"];
type Staged = Pick<DayAction, "stage" | "stageSource">;

/** 훅 기록과 작업 기록에 적히는 글자에서 간다. */
export const STAGE_KEYS: ReadonlyMap<string, StageKey> = new Map([
  ["설계", "design"],
  ["계획", "plan"],
  ["구현", "implement"],
  ["리뷰", "review"],
  ["회고", "retro"],
  ["마무리", "wrap-up"],
]);
const OUTSIDE = "단계 밖";
/** 단계를 적은 두 글이 어긋났을 때 `stageBy`에 적히는 글자다. */
const CONFLICT = "conflict";

const NOT_KNOWN: Staged = { stage: "unknown", stageSource: "none" };

const stageOfWord = (word: string): Stage =>
  word === OUTSIDE ? "outside" : (STAGE_KEYS.get(word) ?? "unknown");

/** 단계 칸이 빈 줄은 뺀다. 줄이 여럿이면 가장 이른 것이다. */
const recordedStages = (lines: StageLine[]): Map<string, Stage> => {
  const latestFirst = lines.toSorted((a, b) => b.atMs - a.atMs);

  return new Map(
    latestFirst.flatMap(({ call, stage, stageBy }): [string, Stage][] => {
      if (call === null || stage === null) return [];

      return [[call, stageBy === CONFLICT ? "unknown" : stageOfWord(stage)]];
    }),
  );
};

const carryStages = (calls: Call[], recorded: Map<string, Stage>) => {
  let last: Stage = "unknown";

  return calls.map(({ call }): [string, Staged] => {
    const own = recorded.get(call);
    last = own ?? last;
    if (own !== undefined) return [call, { stage: own, stageSource: "record" }];
    if (last === "unknown") return [call, NOT_KNOWN];

    return [call, { stage: last, stageSource: "carried" }];
  });
};

export const stageActions = ({
  calls,
  hookLines,
}: {
  /** 때의 차례다. */
  calls: Call[];
  hookLines: StageLine[];
}): Map<string, Staged> => {
  const rootOf = createRootOf(calls);
  const recorded = recordedStages(hookLines);
  const bySession = Map.groupBy(
    calls.filter(({ delegated }) => delegated === null),
    ({ session }) => session,
  );
  const mainStages = new Map(
    [...bySession.values()].flatMap((same) => carryStages(same, recorded)),
  );

  const stageOf = (call: Call): Staged => {
    const staged = mainStages.get(rootOf(call).call) ?? NOT_KNOWN;

    return call.delegated === null || staged.stageSource === "none"
      ? staged
      : { stage: staged.stage, stageSource: "delegated" };
  };

  return new Map(calls.map((call) => [call.call, stageOf(call)]));
};
