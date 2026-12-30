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

/**
 * 때의 차례다. 브랜치로 작업을 알 수 없으면 그 세션이 판정 앞에 마지막으로 한 행동의 작업이고,
 * 그 작업이 그날에 없으면 `null`이다.
 */
export const findViolations = ({
  judgments,
  calls,
  workOf,
  workOfBranch,
  dayKeys,
}: {
  /** 그날의 것이고 같은 판정이 겹치지 않는다. */
  judgments: Judgment[];
  /** 때의 차례다. */
  calls: { call: string; session: string; atMs: number }[];
  workOf: Grouped["workOf"];
  workOfBranch: Grouped["workOfBranch"];
  dayKeys: Set<string>;
}): DayResponse["violations"] => {
  const workBefore = ({ session, atMs }: Judgment) => {
    const last = calls.findLast(
      (call) => call.session === session && call.atMs <= atMs,
    );

    return last === undefined ? null : (workOf.get(last.call) ?? null);
  };

  return judgments
    .filter(isViolated)
    .sort((a, b) => a.atMs - b.atMs)
    .map((judgment) => {
      const work = workOfBranch(judgment.branch) ?? workBefore(judgment);

      return {
        work: work !== null && dayKeys.has(work) ? work : null,
        stage: STAGES[judgment.stage],
        at: new Date(judgment.atMs).toISOString(),
        rule: judgment.rule,
      };
    });
};
