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
  daily: [{ day: "2026-12-29", blocked: 3 }],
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
  daily: [],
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
  daily: [],
};

export const SCENE: Scene = {
  call: "sample-call",
  at: "2026-12-29T05:02:00.000Z",
  repo: "sample-repo",
  branch: "sample-branch",
  session: "sample-session",
  tool: "Bash",
  ruleValue: "sample-hook/sample-pattern",
  pattern: "sample-pattern",
  together: 1,
  alongside: 2,
  nth: 1,
  next: "success",
  nextPattern: null,
  after: "unknown",
  test: false,
};
