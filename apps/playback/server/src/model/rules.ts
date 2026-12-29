import type {
  Count,
  Judgments,
  NoCountKey,
  Ratio,
  ReasonKey,
  RepoCounts,
  RuleRow,
  RulesResponse,
  StatusKey,
  StatusResponse,
  Strength,
} from "../contract.ts";
import { type HookLine, sawTarget } from "../sources/hook-log.ts";
import type { RepoRules } from "../sources/rule-files.ts";
import type { Deny, Judgment, Load } from "../sources/rule-log.ts";
import { MIN_SESSIONS } from "./status-words.ts";

/** 세션 기록을 읽지 못한 세션은 없다. `messageOf`는 부른 번호에서 메시지 번호로 간다. */
export type SessionFacts = Map<
  string,
  { test: boolean; messageOf: Map<string, string> }
>;

type SessionLine = { session: string | null };

type HookSources = { denies: Deny[]; hookLines: HookLine[] };

type BlockCounts = {
  blocked: number;
  againInSession: number;
  /** 같은 세션 안에서 다시 막힌 세션의 수다. */
  againSessions: number;
  sessions: number;
  noSession: number;
};
type RunCounts = {
  ran: number;
  skipped: number;
  unseen: number;
  blocked: number;
};

const NO_RECORD: { none: NoCountKey } = { none: "no-record" };
const UNKNOWN_HOOK = "";

/** 하네스 플러그인 1.14.0의 훅에서 모았다. */
const OFF_LIST_NAMES = new Set([
  "rule-log-judge",
  "rule-log-loaded",
  "rule-log-after-compact",
  "rule-log-signal",
  "rule-log-observe",
  "rule-log-sweep",
  "review-status",
  "conductor-context",
  "identifier-session",
  "cadence-reminder",
  "auto-format",
  "prod-db-check",
]);
const OFF_LIST_PREFIX = "rule-log-";

const isOffListName = (name: string) =>
  OFF_LIST_NAMES.has(name) || name.startsWith(OFF_LIST_PREFIX);

const isFromPlugin = (deny: Deny) => deny.origin !== "project";

const nameBeforeSlash = (rule: string) =>
  rule.includes("/") ? rule.slice(0, rule.indexOf("/")) : "";

/** 훅을 모르면 빈 글자를, 플러그인의 것이 아닌 훅의 줄이면 `null`을 내는 함수를 만든다. */
export const createHookOf = ({
  denies,
  hookLines,
}: HookSources): ((deny: Deny) => string | null) => {
  const names = new Set([
    ...hookLines.map(({ hook }) => hook),
    ...denies
      .filter(isFromPlugin)
      .flatMap(({ hook, rule }) => [hook ?? "", nameBeforeSlash(rule)]),
  ]);

  return (deny) => {
    if (!isFromPlugin(deny)) return null;
    if (deny.hook) return deny.hook;

    const named = nameBeforeSlash(deny.rule);
    if (named !== "") return named;

    return names.has(deny.rule) ? deny.rule : UNKNOWN_HOOK;
  };
};

const factOf = ({ session }: SessionLine, sessions: SessionFacts) =>
  session === null ? undefined : sessions.get(session);

const splitTests = <Line extends SessionLine>(
  lines: Line[],
  sessions: SessionFacts,
) => {
  const isTest = (line: Line) => factOf(line, sessions)?.test === true;

  return {
    real: lines.filter((line) => !isTest(line)),
    test: lines.filter(isTest),
  };
};

/** 시험인지 가리지 못하는 줄의 수다. */
const countUndivided = (lines: SessionLine[], sessions: SessionFacts) =>
  lines.filter((line) => factOf(line, sessions) === undefined).length;

/** 한 메시지에서 같이 막힌 줄은 같은 값이고, 메시지를 모르는 줄은 저마다 다른 값이다. */
const blockKeyOf = (deny: Deny, sessions: SessionFacts): string | Deny => {
  const message =
    deny.call === null
      ? undefined
      : factOf(deny, sessions)?.messageOf.get(deny.call);

  return message === undefined ? deny : JSON.stringify([deny.session, message]);
};

const countBlocks = (denies: Deny[], sessions: SessionFacts): BlockCounts => {
  const blocks = Map.groupBy(denies, (deny) => blockKeyOf(deny, sessions));
  const blockSessions = [...blocks.values()].flatMap(
    ([first]) => first?.session ?? [],
  );
  const perSession = [
    ...Map.groupBy(blockSessions, (session) => session).values(),
  ].map((same) => same.length);

  return {
    blocked: blocks.size,
    againInSession: blockSessions.length - perSession.length,
    againSessions: perSession.filter((count) => count > 1).length,
    sessions: perSession.length,
    noSession: denies.filter(({ session }) => session === null).length,
  };
};

const countRuns = (lines: HookLine[]): RunCounts => {
  const count = (matches: (line: HookLine) => boolean) =>
    lines.filter(matches).length;

  return {
    ran: count(({ outcome }) => sawTarget(outcome)),
    skipped: count(({ outcome }) => outcome === "skipped"),
    unseen: count(({ outcome }) => outcome === "unseen"),
    blocked: count(({ outcome }) => outcome === "blocked"),
  };
};

type RowStatus = Pick<RuleRow, "status" | "reason">;

const statusOf = (
  key: Exclude<StatusKey, "watching">,
  n: number | null,
): RowStatus => ({ status: key, reason: { key, n } });

const watching = (key: ReasonKey, n: number | null): RowStatus => ({
  status: "watching",
  reason: { key, n },
});

/** `blocks`가 `null`이면 막음이 없었는지를 모른다. */
const hookStatus = (blocks: BlockCounts | null, runs: RunCounts): RowStatus => {
  if (blocks !== null) {
    const { againSessions, sessions, blocked } = blocks;
    if (againSessions >= MIN_SESSIONS["again-in-session"]) {
      return statusOf("again-in-session", againSessions);
    }
    if (sessions >= MIN_SESSIONS["again-across-sessions"]) {
      return statusOf("again-across-sessions", sessions);
    }
    if (blocked > 0) return statusOf("awaiting-judgment", blocked);
    if (runs.ran > 0) return statusOf("never-hit", runs.ran);
  }

  const { ran, skipped, unseen } = runs;
  if (ran > 0) return watching("watching-other", null);
  if (skipped > 0 && unseen === 0) return statusOf("nothing-to-see", skipped);
  if (skipped === 0 && unseen === 0) return statusOf("no-record", null);
  if (skipped === 0) return watching("watching-errors-only", unseen);

  return watching("watching-other", null);
};

const hookRow = (
  id: string,
  denies: Deny[],
  lines: HookLine[],
  { sessions, hasRuleLog }: { sessions: SessionFacts; hasRuleLog: boolean },
): RuleRow => {
  const { real, test } = splitTests(denies, sessions);
  const blocks = countBlocks(real, sessions);
  const runs = countRuns(lines);
  const blockCount = (value: number): Count =>
    hasRuleLog ? { value } : NO_RECORD;
  const runCount = (value: number): Count =>
    lines.length > 0 ? { value } : NO_RECORD;

  return {
    kind: "hook",
    id,
    strength: null,
    ...hookStatus(hasRuleLog ? blocks : null, runs),
    blocked: blockCount(blocks.blocked),
    againInSession: blockCount(blocks.againInSession),
    sessions: blockCount(blocks.sessions),
    ran: runCount(runs.ran),
    skipped: runCount(runs.skipped),
    unseen: runCount(runs.unseen),
    blockedRate:
      runs.ran > 0 ? { part: runs.blocked, whole: runs.ran } : NO_RECORD,
    noSession: blocks.noSession,
    daily: [],
    test: { blocked: test.length, judged: 0 },
  };
};

const unknownHookRow = (denies: Deny[], sessions: SessionFacts): RuleRow => {
  const { real, test } = splitTests(denies, sessions);

  return {
    kind: "hook-unknown",
    id: UNKNOWN_HOOK,
    strength: null,
    status: null,
    reason: null,
    blocked: { value: countBlocks(real, sessions).blocked },
    againInSession: NO_RECORD,
    sessions: NO_RECORD,
    ran: NO_RECORD,
    skipped: NO_RECORD,
    unseen: NO_RECORD,
    blockedRate: NO_RECORD,
    noSession: 0,
    daily: [],
    test: { blocked: test.length, judged: 0 },
  };
};

export const buildHookRows = ({
  denies,
  hookLines,
  sessions,
  hasRuleLog,
}: HookSources & { sessions: SessionFacts; hasRuleLog: boolean }): {
  rows: RuleRow[];
  undividedLines: number;
  offListHooks: StatusResponse["offListHooks"];
} => {
  const deniesByHook = Map.groupBy(denies, createHookOf({ denies, hookLines }));
  const linesByHook = Map.groupBy(
    hookLines.filter(({ test }) => !test),
    ({ hook }) => hook,
  );
  const isOffList = (name: string) =>
    isOffListName(name) && !deniesByHook.has(name);

  const unknownDenies = deniesByHook.get(UNKNOWN_HOOK) ?? [];
  const names = new Set([
    ...hookLines.map(({ hook }) => hook),
    ...[...deniesByHook.keys()].flatMap((name) => name ?? []),
  ]);
  const listed = [...names].filter(
    (name) => name !== UNKNOWN_HOOK && !isOffList(name),
  );

  return {
    rows: [
      ...listed.map((name) =>
        hookRow(
          name,
          deniesByHook.get(name) ?? [],
          linesByHook.get(name) ?? [],
          { sessions, hasRuleLog },
        ),
      ),
      ...(unknownDenies.length > 0
        ? [unknownHookRow(unknownDenies, sessions)]
        : []),
    ],
    undividedLines: countUndivided(denies.filter(isFromPlugin), sessions),
    offListHooks: [...linesByHook]
      .filter(([name]) => isOffList(name))
      .map(([name, lines]) => ({
        name,
        lines: lines.length,
        inTable: OFF_LIST_NAMES.has(name),
      }))
      .sort((a, b) => (a.name < b.name ? -1 : 1)),
  };
};

export type RuleCounts = {
  judgments: Judgments;
  rates: { byJudgment: Ratio; byWork: Ratio };
  byRepo: RepoCounts[];
  pairs: { id: string; together: number }[];
};

type RepoOf = (line: { repo: string; session: string | null }) => string;

/** 한 번 부른 판정에서 규칙 하나에 난 결과다. */
type Verdict = Pick<Judgment, "rule" | "result" | "branch"> & {
  /** 부른 번호를 모르면 그 줄 자신이다. */
  invocation: string | Judgment;
  repo: string;
};

type ListedRule = RepoRules["rules"][number] & { repo: string };

const invocationOf = (judgment: Judgment): Verdict["invocation"] => {
  const { call, session, nth } = judgment;

  return call === null ? judgment : JSON.stringify([call, session, nth]);
};

const verdictsOf = (judgments: Judgment[], repoOf: RepoOf): Verdict[] =>
  [...Map.groupBy(judgments, invocationOf)].flatMap(([invocation, lines]) =>
    [...Map.groupBy(lines, ({ rule }) => rule).values()].flatMap((same) => {
      const line = same.find(({ result }) => result === "어김") ?? same[0];
      if (line === undefined) return [];

      const { rule, result, branch } = line;

      return { invocation, rule, result, branch, repo: repoOf(line) };
    }),
  );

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

const ratioOf = (part: number, whole: number): Ratio =>
  whole === 0 ? NO_RECORD : { part, whole };

const isViolated = ({ result }: Verdict) => result === "어김";

const violationRates = (verdicts: Verdict[]): RuleCounts["rates"] => {
  const decided = verdicts.filter(
    ({ result }) => result === "어김" || result === "지킴",
  );
  const countWorks = (counted: Verdict[]) =>
    new Set(
      counted
        .filter(({ branch }) => branch !== null)
        .map(({ repo, branch }) => JSON.stringify([repo, branch])),
    ).size;
  const violated = decided.filter(isViolated);

  return {
    byJudgment: ratioOf(violated.length, decided.length),
    byWork: ratioOf(countWorks(violated), countWorks(decided)),
  };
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

const ruleRow = (
  id: string,
  strength: Strength | null,
  status: RowStatus,
  judgedInTest: number,
): RuleRow => ({
  kind: "rule",
  id,
  strength,
  ...status,
  blocked: NO_RECORD,
  againInSession: NO_RECORD,
  sessions: NO_RECORD,
  ran: null,
  skipped: null,
  unseen: null,
  blockedRate: null,
  noSession: 0,
  daily: [],
  test: { blocked: 0, judged: judgedInTest },
});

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
          judgments: countJudgments(own),
          rates: violationRates(own),
          byRepo: countByRepo(listedByRule.get(id) ?? [], own),
          pairs: countPairs(id, own, violatedTogether),
        },
      ];
    }),
  );

  return {
    rows: [...details].map(([id, counts]) =>
      ruleRow(
        id,
        strengthOf(listedByRule.get(id) ?? []),
        ruleStatus(counts.judgments, countLoads(id)),
        testLinesByRule.get(id)?.length ?? 0,
      ),
    ),
    undividedLines: countUndivided(judgments, sessions),
    totals: { must: totalOf("must"), recommended: totalOf("recommended") },
    details,
  };
};
