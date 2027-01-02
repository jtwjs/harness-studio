import type {
  DashboardProject,
  DashboardResponse,
  NoVerdictKey,
} from "../contract.ts";
import type { Judgment, RuleLog } from "../sources/rule-log.ts";
import { dayKey } from "./hook-rows.ts";
import type { Range } from "./range.ts";
import { isViolated, onePerVerdict } from "./rule-rows.ts";

export type ProjectJudgments = {
  key: string;
  /** 고른 기간의 것이다. 같은 판정이 여러 줄일 수 있다. */
  judgments: Judgment[];
  /** 지금 있는 규칙의 이름이다. 규칙 파일을 못 읽었으면 `null`이다. */
  rules: string[] | null;
  hasHarness: boolean;
};
type Verdicts = DashboardProject["verdicts"];
type CountedVerdicts = Exclude<Verdicts, { none: NoVerdictKey }>;
type Totals = Pick<DashboardResponse["totals"], "judged" | "verdicts">;

const MONTH_IN_NAME = /^\d{4}-\d{2}(?=\.)/;

/** 해당 없음과 모름은 지킴도 위반도 아니라 뺀다. */
const decidedIn = (judgments: Judgment[]) =>
  onePerVerdict(judgments).filter(
    (judgment) => isViolated(judgment) || judgment.result === "지킴",
  );

const findMostViolated = (
  violations: Judgment[],
): CountedVerdicts["mostViolated"] => {
  const [most] = [...Map.groupBy(violations, ({ rule }) => rule)]
    .map(([rule, same]) => ({
      rule,
      violated: same.length,
      lastMs: Math.max(...same.map(({ atMs }) => atMs)),
    }))
    .sort(
      (a, b) =>
        b.violated - a.violated ||
        b.lastMs - a.lastMs ||
        (a.rule < b.rule ? -1 : 1),
    );

  return most === undefined
    ? null
    : { rule: most.rule, violated: most.violated };
};

const countVerdicts = (
  decided: Judgment[],
  hasHarness: boolean,
): Exclude<Verdicts, { none: "unreadable" }> => {
  if (decided.length === 0) {
    return { none: hasHarness ? "no-record" : "no-harness" };
  }
  const violations = decided.filter(isViolated);

  return {
    kept: decided.length - violations.length,
    violated: violations.length,
    mostViolated: findMostViolated(violations),
  };
};

type DecidedProject = Pick<ProjectJudgments, "rules"> & { decided: Judgment[] };

const countJudgedRules = (projects: DecidedProject[]): Totals["judged"] => {
  const readRules = projects
    .map(({ rules }) => rules)
    .filter((rules) => rules !== null);
  if (readRules.length < projects.length) return { none: "unreadable" };

  const decided = projects.flatMap((project) => project.decided);
  if (decided.length === 0) return { none: "no-record" };

  const listedRules = new Set(readRules.flat());
  const judgedRules = new Set(decided.map(({ rule }) => rule));

  return {
    value: judgedRules.intersection(listedRules).size,
    listed: listedRules.size,
  };
};

const sumVerdicts = (projects: DecidedProject[]): Totals["verdicts"] => {
  const judged = projects.filter(({ decided }) => decided.length > 0);
  if (judged.length === 0) return { none: "no-record" };

  const all = judged.flatMap(({ decided }) => decided);
  const violated = all.filter(isViolated).length;

  return { kept: all.length - violated, violated, projects: judged.length };
};

export const buildVerdicts = (
  projects: ProjectJudgments[],
  isUnreadable: boolean,
): {
  /** `key`에서 간다. */
  projects: Map<string, Verdicts>;
  totals: Totals;
} => {
  if (isUnreadable) {
    return {
      projects: new Map(
        projects.map(({ key }) => [key, { none: "unreadable" }]),
      ),
      totals: {
        judged: { none: "unreadable" },
        verdicts: { none: "unreadable" },
      },
    };
  }
  const decidedProjects = projects.map(({ judgments, ...project }) => ({
    ...project,
    decided: decidedIn(judgments),
  }));

  return {
    projects: new Map(
      decidedProjects.map(({ key, decided, hasHarness }) => [
        key,
        countVerdicts(decided, hasHarness),
      ]),
    ),
    totals: {
      judged: countJudgedRules(decidedProjects),
      verdicts: sumVerdicts(decidedProjects),
    },
  };
};

const monthOf = (ms: number) => dayKey(new Date(ms)).slice(0, "YYYY-MM".length);

/** 그 기간의 판정을 다 읽지 못했는지다. 이름으로 달을 모르는 파일은 어느 기간에나 걸린 것으로 본다. */
export const isUnreadIn = (
  { folder, files }: RuleLog["unreadable"],
  { fromMs, toMs }: Range,
): boolean => {
  const firstMonth = monthOf(fromMs);
  const lastMonth = monthOf(toMs - 1);

  return (
    folder ||
    files.some((name) => {
      const month = MONTH_IN_NAME.exec(name)?.[0];

      return month === undefined || (month >= firstMonth && month <= lastMonth);
    })
  );
};
