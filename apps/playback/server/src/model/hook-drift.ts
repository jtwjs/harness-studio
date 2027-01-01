import type { HookGroup } from "../contract.ts";
import { sawTarget } from "../sources/hook-log.ts";
import type { readLinkedRange } from "./range-records.ts";

type RangeRead = Pick<
  ReturnType<typeof readLinkedRange>,
  "actions" | "ownLines" | "works"
>;

/** 작업의 열쇠는 한 프로젝트 안에서만 겹치지 않는다. */
export type HookDrift = {
  hook: string;
  /** 그 훅에 막힌 바로 다음 차례에 또 막힌 작업이다. */
  drifted: Set<string>;
  /** 그 훅이 돌았거나 막은 작업이다. */
  seen: Set<string>;
};
type Sighting = { hook: string; work: string; again: boolean };

/** 기준 브랜치의 세션과 이름을 모르는 훅은 뺀다. */
const sightingsIn = ({ actions, ownLines, works }: RangeRead): Sighting[] => {
  const workKeys = new Set(
    works.filter(({ kind }) => kind === "work").map(({ key }) => key),
  );
  const inWorks = actions.filter(({ work }) => workKeys.has(work));
  const workOf = new Map(inWorks.map(({ call, work }) => [call, work]));

  const blocked = inWorks.flatMap(({ work, blocks }) =>
    blocks
      .filter(({ hook }) => hook !== "")
      .map(({ hook, again }) => ({ hook, work, again })),
  );
  const ran = ownLines
    .filter(({ outcome, test }) => sawTarget(outcome) && !test)
    .flatMap(({ hook, call }) => {
      const work = call === null ? undefined : workOf.get(call);

      return work === undefined ? [] : [{ hook, work, again: false }];
    });

  return [...blocked, ...ran];
};

export const gatherHookDrift = (read: RangeRead): HookDrift[] =>
  [...Map.groupBy(sightingsIn(read), ({ hook }) => hook)].map(
    ([hook, sightings]) => ({
      hook,
      drifted: new Set(
        sightings.filter(({ again }) => again).map(({ work }) => work),
      ),
      seen: new Set(sightings.map(({ work }) => work)),
    }),
  );

export const hookGroupOf = ({
  blocked,
  drifted,
}: {
  blocked: number;
  drifted: number;
}): HookGroup => {
  if (drifted > 0) return "drifted";

  return blocked > 0 ? "not-drifted" : "no-block";
};
