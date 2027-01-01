import type { RuleDetailResponse, RulesResponse } from "@/shared/api";

export type Row = RulesResponse["rows"][number];
export type Scene = RuleDetailResponse["scenes"][number];

export const HOOK_ROW: Row = {
  kind: "hook",
  id: "sample-hook",
  strength: null,
  status: "watching",
  reason: { key: "watching-other", n: null },
  blocked: { value: 3 },
  againInSession: { value: 1 },
  sessions: { value: 2 },
  ran: { value: 40 },
  skipped: { value: 5 },
  unseen: { value: 0 },
  blockedRate: { part: 3, whole: 40 },
  judgments: null,
  violationRate: null,
  noSession: 1,
  group: "not-drifted",
  drifted: { part: 0, whole: 12 },
  blockedAt: [
    "2026-12-29T03:10:00.000Z",
    "2026-12-29T03:40:00.000Z",
    "2026-12-29T05:02:00.000Z",
  ],
  guessed: 0,
  byProject: [{ project: "sample-project", blocked: 3 }],
  blockedEver: { value: 4 },
  violatedAt: [],
  judgedAt: [],
  judgedEver: null,
  files: [],
  test: { blocked: 1, judged: 0 },
};

export const RULE_ROW: Row = {
  ...HOOK_ROW,
  kind: "rule",
  id: "sample-rule",
  strength: "must",
  blocked: { none: "no-record" },
  againInSession: { none: "no-record" },
  sessions: { none: "no-record" },
  ran: null,
  skipped: null,
  unseen: null,
  blockedRate: null,
  judgments: { violated: 0, kept: 5, notApplicable: 0, unknown: 0 },
  violationRate: { part: 0, whole: 5 },
  noSession: 0,
  group: "kept",
  drifted: { part: 0, whole: 4 },
  blockedAt: [],
  guessed: 0,
  byProject: [],
  blockedEver: null,
  violatedAt: [],
  judgedAt: [
    "2026-12-28T02:00:00.000Z",
    "2026-12-28T04:00:00.000Z",
    "2026-12-28T06:00:00.000Z",
    "2026-12-29T02:00:00.000Z",
    "2026-12-29T04:00:00.000Z",
  ],
  judgedEver: { value: 5 },
  files: ["sample.md"],
  test: { blocked: 0, judged: 0 },
};

export const UNKNOWN_HOOK_ROW: Row = {
  ...HOOK_ROW,
  kind: "hook-unknown",
  id: "",
  status: null,
  reason: null,
  againInSession: { none: "no-record" },
  sessions: { none: "no-record" },
  ran: { none: "no-record" },
  skipped: { none: "no-record" },
  unseen: { none: "no-record" },
  blockedRate: { none: "no-record" },
  noSession: 0,
  group: null,
  drifted: null,
  blockedEver: null,
};

/** 줄 말고는 비어 있는 상세다. */
export const hookDetail = (row: Row): RuleDetailResponse => ({
  row,
  scenes: [],
  byProject: [],
  verdicts: null,
  ruleProjects: null,
  pairs: [],
  patterns: [],
  nextCounts: [],
  fixedAt: "unknown",
  measured: {
    from: "2026-11-05T00:00:00.000Z",
    to: "2026-12-01T01:00:00.000Z",
    readAt: "2026-12-01T01:01:00.000Z",
  },
});

/** 줄 말고는 비어 있는 규칙의 상세다. */
export const ruleDetail = (row: Row): RuleDetailResponse => ({
  ...hookDetail(row),
  byProject: null,
  verdicts: [],
  ruleProjects: [],
  patterns: null,
  nextCounts: null,
});

export const SCENE: Scene = {
  call: "sample-call",
  at: "2026-12-29T05:02:00.000Z",
  repo: "sample-repo",
  branch: "sample-branch",
  session: "sample-session",
  project: "sample-project",
  work: { key: "sample-work", name: "sample-work", track: null },
  tool: "Bash",
  targetName: null,
  guessed: false,
  ruleValue: "sample-hook/sample-pattern",
  pattern: "sample-pattern",
  together: 1,
  alongside: 2,
  nth: 1,
  next: "success",
  nextPattern: null,
  after: "unknown",
};
