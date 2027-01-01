import { describe, expect, it } from "vitest";
import {
  createQueryClient,
  type RuleDetailResponse,
  type RulesResponse,
  type SceneSourceResponse,
  type StatusResponse,
} from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  HOOK_ROW as ROW,
  SCENE,
  type Row,
  type Scene,
} from "@/shared/test/rule-samples.ts";
import { ruleQueries } from "./rule-queries.ts";
import { ruleHandlers } from "./rule.msw.ts";

type Reason = NonNullable<Row["reason"]>["key"];
type NoCount = Extract<Row["blocked"], { none: string }>["none"];
type Action = SceneSourceResponse["blocked"];
type NoNext = Extract<SceneSourceResponse["next"], { none: string }>["none"];
type Folder = StatusResponse["folders"][number];
type UnreadableFile = StatusResponse["unreadableFiles"][number]["key"];

// 값이 하나라도 빠지면 타입 검사가 잡는다.
const every = <Key extends string>(keys: Record<Key, true>) =>
  Object.keys(keys) as Key[];

const INDEX_STATES = every<StatusResponse["index"]["state"]>({
  building: true,
  ready: true,
});
const INDEX_PROBLEMS = every<NonNullable<StatusResponse["index"]["problem"]>>({
  "inside-repo": true,
  "inside-records": true,
  denied: true,
});
const KINDS = every<Row["kind"]>({
  rule: true,
  hook: true,
  "hook-outside": true,
  "hook-unknown": true,
});
const GROUPS = every<NonNullable<Row["group"]>>({
  drifted: true,
  "not-drifted": true,
  "no-block": true,
  violated: true,
  kept: true,
  "never-hit": true,
  "not-judged": true,
});
const VERDICT_RESULTS = every<
  NonNullable<RuleDetailResponse["verdicts"]>[number]["result"]
>({
  violated: true,
  kept: true,
  notApplicable: true,
  unknown: true,
});
const STRENGTHS = every<NonNullable<Row["strength"]>>({
  must: true,
  recommended: true,
});
const STATUSES = every<NonNullable<Row["status"]>>({
  "harm-heavy": true,
  "again-in-session": true,
  "again-across-sessions": true,
  "measuring-after-fix": true,
  "awaiting-judgment": true,
  "never-hit": true,
  "nothing-to-see": true,
  "no-record": true,
  watching: true,
});
const REASONS = every<Reason>({
  "harm-heavy": true,
  "again-in-session": true,
  "again-across-sessions": true,
  "measuring-after-fix": true,
  "awaiting-judgment": true,
  "never-hit": true,
  "nothing-to-see": true,
  "no-record": true,
  "watching-errors-only": true,
  "watching-loaded-only": true,
  "watching-unknown-only": true,
  "watching-other": true,
});
const NO_COUNTS = every<NoCount>({
  "no-record": true,
  counting: true,
  unreadable: true,
});
const NEXTS = every<Scene["next"]>({
  "blocked-again": true,
  "blocked-other": true,
  success: true,
  failure: true,
  "user-interrupted": true,
  none: true,
  running: true,
  "no-record": true,
});
const AFTERS = every<Scene["after"]>({
  fixed: true,
  detour: true,
  "still-blocked": true,
  unknown: true,
});
const NO_NEXTS = every<NoNext>({
  none: true,
  "user-interrupted": true,
  running: true,
});
const FOLDERS = every<Folder["key"]>({
  "rule-log": true,
  "hook-log": true,
  "session-log": true,
  data: true,
});
const FOLDER_STATES = every<Folder["state"]>({
  ok: true,
  unset: true,
  missing: true,
  denied: true,
  "no-known-lines": true,
  "inside-repo": true,
  "inside-records": true,
});
const UNREADABLE_FILES = every<UnreadableFile>({
  "rule-log": true,
  "hook-log": true,
});

const HOOK = "sample-hook";
const PERIOD = { days: 7, lastDay: "2026-12-29", project: null } as const;
const CALL = "sample-call";
const AT = "2026-12-29T05:02:00.000Z";
const MEASURED = { from: AT, to: null, readAt: AT };
const PIECE = { text: "sample text", length: 9_000, cut: true };
const JUDGMENTS = { violated: 1, kept: 2, notApplicable: 3, unknown: 4 };

const RULES: RulesResponse = {
  project: null,
  days: null,
  lastDay: null,
  recordedFrom: { blocks: null, violations: null },
  noProjectViolations: 1,
  nextCounts: NEXTS.map((next) => ({ next, blocked: 1 })),
  noProjectBlocks: 2,
  rows: [
    ...KINDS.map((kind) => ({ ...ROW, kind })),
    ...GROUPS.map((group) => ({ ...ROW, group })),
    ...STATUSES.map((status) => ({ ...ROW, status })),
    ...REASONS.map((key) => ({ ...ROW, reason: { key, n: 2 } })),
    ...STRENGTHS.map((strength) => ({
      ...ROW,
      strength,
      judgments: JUDGMENTS,
      violationRate: { part: 1, whole: 3 },
    })),
    ...NO_COUNTS.map((none) => ({
      ...ROW,
      status: null,
      reason: null,
      group: null,
      drifted: null,
      blockedEver: null,
      blocked: { none },
      blockedRate: { none },
      judgments: { none },
      ran: null,
      skipped: null,
      unseen: null,
    })),
  ],
  judgments: { must: JUDGMENTS, recommended: { none: "no-record" } },
  measured: MEASURED,
};

const RULES_IN_PERIOD: RulesResponse[] = ([1, 7, 30] as const).map((days) => ({
  ...RULES,
  project: "sample-project",
  days,
  lastDay: "2026-12-29",
  recordedFrom: { blocks: AT, violations: AT },
}));

const DETAIL: RuleDetailResponse = {
  row: ROW,
  scenes: [
    ...NEXTS.map((next) => ({ ...SCENE, next, nextPattern: "sample-pattern" })),
    ...AFTERS.map((after) => ({ ...SCENE, after })),
    { ...SCENE, targetName: "sample.ts", guessed: true },
    {
      ...SCENE,
      work: { key: "sample-work", name: "sample-work", track: "sample-track" },
    },
    {
      ...SCENE,
      call: null,
      branch: null,
      session: null,
      project: null,
      work: null,
      tool: null,
      alongside: null,
      nth: null,
    },
  ],
  byProject: [
    { project: "sample-project", blocked: 3, drifted: { part: 1, whole: 12 } },
  ],
  verdicts: [
    ...VERDICT_RESULTS.map((result) => ({
      call: "sample-call",
      at: AT,
      result,
      project: "sample-project",
      work: { key: "sample-work", name: "sample-work", track: null },
      branch: "sample-branch",
      places: ["sample.ts:1", "sample.ts:9"],
    })),
    {
      call: null,
      at: AT,
      result: "kept",
      project: null,
      work: null,
      branch: null,
      places: [],
    },
  ],
  ruleProjects: [
    {
      project: "sample-project",
      judgments: JUDGMENTS,
      drifted: { part: 1, whole: 2 },
      file: "sample.md",
      text: "sample text",
    },
    {
      project: "other-project",
      judgments: { none: "no-record" },
      drifted: { none: "no-record" },
      file: null,
      text: null,
    },
  ],
  leftOutOfDrift: 2,
  pairs: [{ id: "sample-rule", together: 2 }],
  patterns: [{ pattern: "sample-pattern", blocked: 3 }],
  nextCounts: NEXTS.map((next) => ({ next, blocked: 1 })),
  fixedAt: "unknown",
  measured: MEASURED,
};

const ACTIONS = Object.values({
  command: { tool: "Bash", kind: "command", command: PIECE },
  write: { tool: "Write", kind: "write", path: "a.ts", content: PIECE },
  edit: {
    tool: "Edit",
    kind: "edit",
    path: "a.ts",
    before: PIECE,
    after: PIECE,
  },
  path: {
    tool: "Read",
    kind: "path",
    path: "a.ts",
    range: { offset: 1, limit: null, pages: null },
  },
  input: { tool: "Other", kind: "input", path: null, input: PIECE },
} satisfies { [Kind in Action["kind"]]: Extract<Action, { kind: Kind }> });

const SOURCE: SceneSourceResponse = {
  call: CALL,
  blocked: { tool: "Bash", kind: "command", command: PIECE },
  said: PIECE,
  next: { none: "none" },
  results: NEXTS.map((next) => ({
    ruleValue: "sample-hook/sample-pattern",
    next,
    nextPattern: null,
  })),
};

const SOURCES: SceneSourceResponse[] = [
  ...ACTIONS.map((action) => ({ ...SOURCE, blocked: action, next: action })),
  ...NO_NEXTS.map((none) => ({ ...SOURCE, next: { none } })),
  { ...SOURCE, said: { none: "no-record" } },
];

const STATUS: StatusResponse = {
  folders: [
    ...FOLDERS.map((key) => ({
      key,
      setting: "SAMPLE_DIR",
      path: "/sample",
      state: "ok" as const,
    })),
    ...FOLDER_STATES.map((state) => ({
      key: "rule-log" as const,
      setting: "SAMPLE_DIR",
      path: null,
      state,
    })),
  ],
  brokenLines: 1,
  unreadKinds: [{ kind: "sample-kind", lines: 2 }],
  widerHookLines: 3,
  outsideHookLines: { project: 1, gate: 2, other: 3 },
  undividedLines: 4,
  unreadableRepos: ["sample-repo"],
  offListHooks: [{ name: "sample-off-list", lines: 5, inTable: false }],
  unreadableFiles: UNREADABLE_FILES.map((key) => ({ key, files: 1 })),
  reading: true,
  readAt: AT,
  records: { known: 3, found: 2 },
  index: { state: "building", readFiles: 6, totalFiles: 7, problem: null },
};

const INDEXES: StatusResponse["index"][] = [
  ...INDEX_STATES.map((state) => ({ ...STATUS.index, state })),
  ...INDEX_PROBLEMS.map((problem) => ({ ...STATUS.index, problem })),
];

const receiveStatus = (status: StatusResponse) => {
  server.use(ruleHandlers.status(status));

  return createQueryClient().fetchQuery(ruleQueries.status());
};
const receiveRules = (rules: RulesResponse) => {
  server.use(ruleHandlers.list(rules));

  return createQueryClient().fetchQuery(
    ruleQueries.list({
      days: rules.days ?? 7,
      lastDay: rules.lastDay ?? "2026-12-29",
      project: rules.project,
    }),
  );
};
const receiveSource = (source: SceneSourceResponse) => {
  server.use(ruleHandlers.source(CALL, source));

  return createQueryClient().fetchQuery(ruleQueries.source(CALL));
};

describe("고른 기간과 프로젝트의 주소", () => {
  const askedOf = async (project: string | null) => {
    const asked: string[] = [];
    server.use(
      ruleHandlers.answeringList((query) => {
        asked.push(query.toString());

        return RULES;
      }),
    );
    await createQueryClient().fetchQuery(
      ruleQueries.list({ days: 30, lastDay: "2026-12-29", project }),
    );

    return asked.map((text) => Object.fromEntries(new URLSearchParams(text)));
  };

  context("프로젝트를 고른 경우", () => {
    it("세 값을 쿼리로 보낸다", async () => {
      expect(await askedOf("sample/project")).toEqual([
        { days: "30", lastDay: "2026-12-29", project: "sample/project" },
      ]);
    });
  });

  context("프로젝트를 고르지 않은 경우", () => {
    it("프로젝트를 보내지 않는다", async () => {
      expect(await askedOf(null)).toEqual([
        { days: "30", lastDay: "2026-12-29" },
      ]);
    });
  });
});

describe("계약이 정한 값이 하나도 빠짐없이 든 답", () => {
  context("화면이 그 답을 받은 경우", () => {
    it("모든 값을 받아들인다", async () => {
      server.use(
        ruleHandlers.detail(`hook/${HOOK}`, DETAIL),
        ruleHandlers.status(STATUS),
      );
      const client = createQueryClient();

      for (const rules of [RULES, ...RULES_IN_PERIOD]) {
        expect(await receiveRules(rules)).toEqual(rules);
      }
      expect(
        await client.fetchQuery(ruleQueries.detail("hook", HOOK, PERIOD)),
      ).toEqual(DETAIL);
      expect(await client.fetchQuery(ruleQueries.status())).toEqual(STATUS);
      for (const byProject of [null, []]) {
        server.use(
          ruleHandlers.detail(`hook/${HOOK}`, { ...DETAIL, byProject }),
        );
        expect(
          await createQueryClient().fetchQuery(
            ruleQueries.detail("hook", HOOK, PERIOD),
          ),
        ).toEqual({ ...DETAIL, byProject });
      }
      for (const index of INDEXES) {
        expect(await receiveStatus({ ...STATUS, index })).toEqual({
          ...STATUS,
          index,
        });
      }
      for (const source of SOURCES) {
        expect(await receiveSource(source)).toEqual(source);
      }
    });
  });
});
