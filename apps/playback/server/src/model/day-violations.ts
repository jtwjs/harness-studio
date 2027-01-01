import type { DayResponse } from "../contract.ts";
import type { Judgment } from "../sources/rule-log.ts";
import { isViolated } from "./rule-rows.ts";
import type { groupWorks } from "./works.ts";

type Violation = DayResponse["violations"][number];
type Grouped = ReturnType<typeof groupWorks>;

const STAGES = {
  계획: "plan",
  구현: "implement",
} as const satisfies Record<Judgment["stage"], Violation["stage"]>;

type JudgedRange = {
  /** 범위 안의 것이고 같은 판정이 겹치지 않는다. */
  judgments: Judgment[];
  /** 때의 차례다. */
  calls: { call: string; session: string; atMs: number }[];
  workOf: Grouped["workOf"];
  workOfBranch: Grouped["workOfBranch"];
  dayKeys: Set<string>;
};
type PlacedJudgment = { judgment: Judgment; work: string | null };

/**
 * 받은 차례다. 브랜치로 작업을 알 수 없으면 그 세션이 판정 앞에 마지막으로 한 행동의 작업이고,
 * 그 작업이 범위에 없으면 `null`이다.
 */
export const placeJudgments = ({
  judgments,
  calls,
  workOf,
  workOfBranch,
  dayKeys,
}: JudgedRange): PlacedJudgment[] => {
  const workBefore = ({ session, atMs }: Judgment) => {
    const last = calls.findLast(
      (call) => call.session === session && call.atMs <= atMs,
    );

    return last === undefined ? null : (workOf.get(last.call) ?? null);
  };

  return judgments.map((judgment) => {
    const work = workOfBranch(judgment.branch) ?? workBefore(judgment);

    return {
      judgment,
      work: work !== null && dayKeys.has(work) ? work : null,
    };
  });
};

/** 때의 차례다. */
export const findViolations = ({
  judgments,
  ...range
}: JudgedRange): DayResponse["violations"] =>
  placeJudgments({ ...range, judgments: judgments.filter(isViolated) })
    .sort((a, b) => a.judgment.atMs - b.judgment.atMs)
    .map(({ judgment, work }) => ({
      work,
      stage: STAGES[judgment.stage],
      at: new Date(judgment.atMs).toISOString(),
      rule: judgment.rule,
    }));
