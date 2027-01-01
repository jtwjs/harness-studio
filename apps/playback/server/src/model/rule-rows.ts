import type {
  Judgments,
  Ratio,
  RuleRow,
  RulesResponse,
  Strength,
} from "../contract.ts";
import type { RepoRules } from "../sources/rule-files.ts";
import type { Judgment, Load } from "../sources/rule-log.ts";
import { isIn, type Range } from "./range.ts";
import { type RuleDrift, ruleGroupOf } from "./rule-drift.ts";
import {
  countUndivided,
  NO_RECORD,
  NOT_COUNTED,
  type RepoOf,
  type RowStatus,
  type SessionFacts,
  splitTests,
  statusOf,
  sumDrifts,
  watching,
} from "./rows.ts";

export type RuleCounts = {
  pairs: { id: string; together: number }[];
};

/** 한 번 부른 판정에서 규칙 하나에 난 결과다. */
type Verdict = Pick<Judgment, "rule" | "result" | "atMs"> & {
  /** 부른 번호를 모르면 그 줄 자신이다. */
  invocation: string | Judgment;
  repo: string;
};

type ListedRule = RepoRules["rules"][number] & { repo: string };

export const isViolated = ({ result }: Pick<Judgment, "result">) =>
  result === "어김";

const invocationOf = (judgment: Judgment): Verdict["invocation"] => {
  const { call, session, nth } = judgment;

  return call === null ? judgment : JSON.stringify([call, session, nth]);
};

/** 한 번 부른 판정에서 규칙마다 한 묶음이다. */
const groupByVerdict = (judgments: Judgment[]): Judgment[][] =>
  [...Map.groupBy(judgments, invocationOf).values()].flatMap((lines) => [
    ...Map.groupBy(lines, ({ rule }) => rule).values(),
  ]);

/** 어김이 있으면 어김인 줄이다. */
const representativeOf = (same: Judgment[]) => same.find(isViolated) ?? same[0];

/** 한 번 부른 판정에서 규칙마다 한 줄이다. */
export const onePerVerdict = (judgments: Judgment[]): Judgment[] =>
  groupByVerdict(judgments).flatMap((same) => representativeOf(same) ?? []);

/** `judgment`는 `onePerVerdict`가 고르는 줄이고, `places`는 어긴 자리 모두를 기록의 차례로 한 번씩 낸 것이다. */
export const findPlacedVerdicts = (
  judgments: Judgment[],
): { judgment: Judgment; places: string[] }[] =>
  groupByVerdict(judgments).flatMap((same) => {
    const judgment = representativeOf(same);
    if (judgment === undefined) return [];
    const places = same.filter(isViolated).flatMap(({ where }) => where || []);

    return [{ judgment, places: [...new Set(places)] }];
  });

const verdictsOf = (judgments: Judgment[], repoOf: RepoOf): Verdict[] =>
  onePerVerdict(judgments).map((line) => ({
    invocation: invocationOf(line),
    rule: line.rule,
    result: line.result,
    atMs: line.atMs,
    repo: repoOf(line),
  }));

export const countViolations = (judgments: Judgment[], range: Range) =>
  onePerVerdict(judgments).filter(
    (line) => isViolated(line) && isIn(range, line),
  ).length;

const timesOf = (verdicts: Verdict[]) =>
  verdicts
    .map(({ atMs }) => atMs)
    .sort((a, b) => a - b)
    .map((ms) => new Date(ms).toISOString());

export const countJudgments = (
  verdicts: Pick<Judgment, "result">[],
): Judgments => {
  if (verdicts.length === 0) return NO_RECORD;

  const count = (result: Judgment["result"]) =>
    verdicts.filter((verdict) => verdict.result === result).length;

  return {
    violated: count("어김"),
    kept: count("지킴"),
    notApplicable: count("해당없음"),
    unknown: count("모름"),
  };
};

const violationRateOf = (judgments: Judgments): Ratio => {
  if ("none" in judgments) return judgments;

  const { violated, kept } = judgments;

  return { part: violated, whole: violated + kept };
};

const countPairs = (
  id: string,
  verdicts: Verdict[],
  violatedTogether: Map<Verdict["invocation"], Verdict[]>,
): RuleCounts["pairs"] => {
  const others = verdicts
    .filter(isViolated)
    .flatMap(({ invocation }) => violatedTogether.get(invocation) ?? [])
    .map(({ rule }) => rule)
    .filter((rule) => rule !== id);

  return [...Map.groupBy(others, (rule) => rule)]
    .map(([rule, same]) => ({ id: rule, together: same.length }))
    .sort((a, b) => b.together - a.together || (a.id < b.id ? -1 : 1));
};

const strengthOf = (listed: ListedRule[]): Strength | null => {
  if (listed.length === 0) return null;

  return listed.some(({ strength }) => strength === "must")
    ? "must"
    : "recommended";
};

const LOADED_RULE_FILE = /\.claude\/rules\/([^/]+)$/;

const ruleFileKey = (repo: string, file: string) =>
  JSON.stringify([repo, file]);

const countLoadsByFile = (loads: Load[], repoOf: RepoOf) => {
  const keys = loads.flatMap((load) => {
    const file = LOADED_RULE_FILE.exec(load.file ?? "")?.[1];

    return file === undefined ? [] : ruleFileKey(repoOf(load), file);
  });

  return new Map(
    [...Map.groupBy(keys, (key) => key)].map(([key, same]) => [
      key,
      same.length,
    ]),
  );
};

const ruleStatus = (judgments: Judgments, loaded: number): RowStatus => {
  if ("none" in judgments) {
    return loaded > 0
      ? watching("watching-loaded-only", loaded)
      : statusOf("no-record", null);
  }

  const { violated, kept, notApplicable, unknown } = judgments;
  if (violated > 0) return watching("watching-other", null);
  if (kept > 0) return statusOf("never-hit", kept);

  return watching("watching-unknown-only", notApplicable + unknown);
};

const ruleRow = ({
  id,
  listed,
  verdicts,
  everVerdicts,
  drifts,
  isEverRecorded,
  loaded,
  judgedInTest,
}: {
  id: string;
  listed: ListedRule[];
  /** 고른 기간의 것이다. */
  verdicts: Verdict[];
  everVerdicts: Verdict[];
  /** 세지 못했으면 까닭이다. */
  drifts: RuleDrift[] | typeof NO_RECORD;
  isEverRecorded: boolean;
  loaded: number;
  judgedInTest: number;
}): RuleRow => {
  const judgments = countJudgments(verdicts);

  return {
    kind: "rule",
    id,
    strength: strengthOf(listed),
    ...ruleStatus(countJudgments(everVerdicts), loaded),
    blocked: NO_RECORD,
    againInSession: NO_RECORD,
    sessions: NO_RECORD,
    ran: null,
    skipped: null,
    unseen: null,
    blockedRate: null,
    judgments,
    violationRate: violationRateOf(judgments),
    noSession: 0,
    ...NOT_COUNTED,
    group: ruleGroupOf(judgments),
    drifted: "none" in drifts ? drifts : sumDrifts(drifts),
    violatedAt: timesOf(verdicts.filter(isViolated)),
    judgedAt: timesOf(verdicts),
    judgedEver: isEverRecorded ? { value: everVerdicts.length } : NO_RECORD,
    files: [...new Set(listed.map(({ file }) => file))].sort(),
    test: { blocked: 0, judged: judgedInTest },
  };
};

export const buildRuleRows = ({
  judgments,
  loads,
  repoRules,
  sessions,
  repoOf,
  range,
  drifts,
  firstJudgedMs,
}: {
  /** 고른 프로젝트의 것이고 기간 밖의 것도 든다. */
  judgments: Judgment[];
  loads: Load[];
  repoRules: RepoRules[];
  sessions: SessionFacts;
  /** `repoRules`의 `repo`와 같은 이름을 낸다. */
  repoOf: RepoOf;
  range: Range;
  /** 고른 프로젝트마다의 것을 이었다. 같은 규칙이 여러 번 든다. 세지 못했으면 까닭이다. */
  drifts: RuleDrift[] | typeof NO_RECORD;
  /** 판정 기록의 시작이다. 한 줄도 없으면 `null`이다. */
  firstJudgedMs: number | null;
}): {
  rows: RuleRow[];
  undividedLines: number;
  totals: RulesResponse["judgments"];
  details: Map<string, RuleCounts>;
} => {
  const { real, test } = splitTests(judgments, sessions);
  const everVerdicts = verdictsOf(real, repoOf);
  const everByRule = Map.groupBy(everVerdicts, ({ rule }) => rule);
  const verdicts = everVerdicts.filter((verdict) => isIn(range, verdict));
  const verdictsByRule = Map.groupBy(verdicts, ({ rule }) => rule);
  const violatedTogether = Map.groupBy(
    verdicts.filter(isViolated),
    ({ invocation }) => invocation,
  );
  const listedByRule = Map.groupBy(
    repoRules.flatMap(({ repo, rules }) =>
      rules.map((rule) => ({ ...rule, repo })),
    ),
    ({ id }) => id,
  );
  const testLinesByRule = Map.groupBy(
    test.filter((line) => isIn(range, line)),
    ({ rule }) => rule,
  );
  const loadsByFile = countLoadsByFile(
    splitTests(loads, sessions).real,
    repoOf,
  );

  const isRecorded = firstJudgedMs !== null && firstJudgedMs < range.toMs;
  const driftsByRule =
    isRecorded && !("none" in drifts)
      ? Map.groupBy(drifts, ({ rule }) => rule)
      : null;

  const countLoads = (id: string) =>
    [
      ...new Set(
        (listedByRule.get(id) ?? []).map(({ repo, file }) =>
          ruleFileKey(repo, file),
        ),
      ),
    ].reduce((sum, key) => sum + (loadsByFile.get(key) ?? 0), 0);
  const totalOf = (strength: Strength) =>
    countJudgments(
      verdicts.filter(({ rule, repo }) => {
        const listed = listedByRule.get(rule) ?? [];

        return (
          strengthOf(listed.filter((entry) => entry.repo === repo)) === strength
        );
      }),
    );

  const ids = [
    ...new Set([
      ...listedByRule.keys(),
      ...verdictsByRule.keys(),
      ...testLinesByRule.keys(),
    ]),
  ].sort();
  const details = new Map(
    ids.map((id): [string, RuleCounts] => [
      id,
      {
        pairs: countPairs(id, verdictsByRule.get(id) ?? [], violatedTogether),
      },
    ]),
  );

  return {
    rows: ids.map((id) =>
      ruleRow({
        id,
        listed: listedByRule.get(id) ?? [],
        verdicts: verdictsByRule.get(id) ?? [],
        everVerdicts: everByRule.get(id) ?? [],
        drifts:
          driftsByRule === null ? NO_RECORD : (driftsByRule.get(id) ?? []),
        isEverRecorded: firstJudgedMs !== null,
        loaded: countLoads(id),
        judgedInTest: testLinesByRule.get(id)?.length ?? 0,
      }),
    ),
    undividedLines: countUndivided(judgments, sessions),
    totals: { must: totalOf("must"), recommended: totalOf("recommended") },
    details,
  };
};
