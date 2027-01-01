import type {
  Judgments,
  Ratio,
  RepoCounts,
  RuleRow,
  RulesResponse,
  Strength,
} from "../contract.ts";
import type { RepoRules } from "../sources/rule-files.ts";
import type { Judgment, Load } from "../sources/rule-log.ts";
import {
  countUndivided,
  NO_RECORD,
  NOT_COUNTED,
  type RepoOf,
  type RowStatus,
  type SessionFacts,
  splitTests,
  statusOf,
  watching,
} from "./rows.ts";

export type RuleCounts = {
  violationRateByWork: Ratio;
  byRepo: RepoCounts[];
  pairs: { id: string; together: number }[];
};

/** 한 번 부른 판정에서 규칙 하나에 난 결과다. */
type Verdict = Pick<Judgment, "rule" | "result" | "branch"> & {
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

/** 한 번 부른 판정에서 규칙마다 한 줄이다. 어김이 있으면 어김인 줄이다. */
export const onePerVerdict = (judgments: Judgment[]): Judgment[] =>
  [...Map.groupBy(judgments, invocationOf).values()].flatMap((lines) =>
    [...Map.groupBy(lines, ({ rule }) => rule).values()].flatMap(
      (same) => same.find(isViolated) ?? same[0] ?? [],
    ),
  );

const verdictsOf = (judgments: Judgment[], repoOf: RepoOf): Verdict[] =>
  onePerVerdict(judgments).map((line) => ({
    invocation: invocationOf(line),
    rule: line.rule,
    result: line.result,
    branch: line.branch,
    repo: repoOf(line),
  }));

const countJudgments = (verdicts: Verdict[]): Judgments => {
  if (verdicts.length === 0) return NO_RECORD;

  const count = (result: Verdict["result"]) =>
    verdicts.filter((verdict) => verdict.result === result).length;

  return {
    violated: count("어김"),
    kept: count("지킴"),
    notApplicable: count("해당없음"),
    unknown: count("모름"),
  };
};

const violationRateOf = (
  verdicts: Verdict[],
  count: (counted: Verdict[]) => number,
): Ratio => {
  if (verdicts.length === 0) return NO_RECORD;

  const violated = verdicts.filter(isViolated);
  const kept = verdicts.filter(({ result }) => result === "지킴");

  return { part: count(violated), whole: count([...violated, ...kept]) };
};

const countVerdicts = (verdicts: Verdict[]) => verdicts.length;

const countWorks = (verdicts: Verdict[]) =>
  new Set(
    verdicts
      .filter(({ branch }) => branch !== null)
      .map(({ repo, branch }) => JSON.stringify([repo, branch])),
  ).size;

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

const countByRepo = (listed: ListedRule[], verdicts: Verdict[]): RepoCounts[] =>
  [...new Set([...listed, ...verdicts].map(({ repo }) => repo))]
    .sort()
    .map((repo) => ({
      repo,
      blocked: NO_RECORD,
      judgments: countJudgments(
        verdicts.filter((verdict) => verdict.repo === repo),
      ),
    }));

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
  loaded,
  judgedInTest,
}: {
  id: string;
  listed: ListedRule[];
  verdicts: Verdict[];
  loaded: number;
  judgedInTest: number;
}): RuleRow => {
  const judgments = countJudgments(verdicts);

  return {
    kind: "rule",
    id,
    strength: strengthOf(listed),
    ...ruleStatus(judgments, loaded),
    blocked: NO_RECORD,
    againInSession: NO_RECORD,
    sessions: NO_RECORD,
    ran: null,
    skipped: null,
    unseen: null,
    blockedRate: null,
    judgments,
    violationRate: violationRateOf(verdicts, countVerdicts),
    noSession: 0,
    ...NOT_COUNTED,
    test: { blocked: 0, judged: judgedInTest },
  };
};

export const buildRuleRows = ({
  judgments,
  loads,
  repoRules,
  sessions,
  repoOf,
}: {
  judgments: Judgment[];
  loads: Load[];
  repoRules: RepoRules[];
  sessions: SessionFacts;
  repoOf: RepoOf;
}): {
  rows: RuleRow[];
  undividedLines: number;
  totals: RulesResponse["judgments"];
  details: Map<string, RuleCounts>;
} => {
  const { real, test } = splitTests(judgments, sessions);
  const verdicts = verdictsOf(real, repoOf);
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
  const testLinesByRule = Map.groupBy(test, ({ rule }) => rule);
  const loadsByFile = countLoadsByFile(
    splitTests(loads, sessions).real,
    repoOf,
  );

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
    ...new Set([...listedByRule.keys(), ...judgments.map(({ rule }) => rule)]),
  ].sort();
  const details = new Map(
    ids.map((id): [string, RuleCounts] => {
      const own = verdictsByRule.get(id) ?? [];

      return [
        id,
        {
          violationRateByWork: violationRateOf(own, countWorks),
          byRepo: countByRepo(listedByRule.get(id) ?? [], own),
          pairs: countPairs(id, own, violatedTogether),
        },
      ];
    }),
  );

  return {
    rows: ids.map((id) =>
      ruleRow({
        id,
        listed: listedByRule.get(id) ?? [],
        verdicts: verdictsByRule.get(id) ?? [],
        loaded: countLoads(id),
        judgedInTest: testLinesByRule.get(id)?.length ?? 0,
      }),
    ),
    undividedLines: countUndivided(judgments, sessions),
    totals: { must: totalOf("must"), recommended: totalOf("recommended") },
    details,
  };
};
