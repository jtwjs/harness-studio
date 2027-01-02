import { z } from "zod";

import type {
  ActionSourceResponse,
  ActivityResponse,
  ApiError,
  ChangeAddedResponse,
  ChangeEvent,
  DashboardResponse,
  DayResponse,
  FoundProjectsResponse,
  PeriodResponse,
  ProjectsResponse,
  RuleDetailResponse,
  RuleReasonsResponse,
  RulesResponse,
  SceneSourceResponse,
  SessionPlacesResponse,
  StatusResponse,
  WorkStagesResponse,
} from "./contract.ts";

/** 스키마가 계약보다 좁아도, 넓어도 타입 오류가 난다. */
const matching =
  <Contract>() =>
  <Schema extends z.ZodType<Contract>>(
    schema: [Contract] extends [z.output<Schema>] ? Schema : never,
  ): Schema =>
    schema;

const noCount = z.object({
  none: z.enum(["no-record", "counting", "unreadable"]),
});
const count = z.union([z.object({ value: z.number() }), noCount]);
const ratio = z.union([
  z.object({ part: z.number(), whole: z.number() }),
  noCount,
]);
const judgmentCounts = z.object({
  violated: z.number(),
  kept: z.number(),
  notApplicable: z.number(),
  unknown: z.number(),
});
const judgments = z.union([judgmentCounts, noCount]);
const measured = z.object({
  from: z.string().nullable(),
  to: z.string().nullable(),
  readAt: z.string(),
});

const periodDays = z.literal([1, 7, 30]);
const recordedFrom = z.object({
  blocks: z.string().nullable(),
  violations: z.string().nullable(),
});

const status = z.enum([
  "harm-heavy",
  "again-in-session",
  "again-across-sessions",
  "measuring-after-fix",
  "awaiting-judgment",
  "never-hit",
  "nothing-to-see",
  "no-record",
  "watching",
]);
const reason = z.object({
  key: z.enum([
    ...status.exclude(["watching"]).options,
    "watching-errors-only",
    "watching-loaded-only",
    "watching-unknown-only",
    "watching-other",
  ]),
  n: z.number().nullable(),
});

const row = z.object({
  kind: z.enum(["rule", "hook", "hook-outside", "hook-unknown"]),
  id: z.string(),
  strength: z.enum(["must", "recommended"]).nullable(),
  status: status.nullable(),
  reason: reason.nullable(),
  blocked: count,
  againInSession: count,
  sessions: count,
  ran: count.nullable(),
  skipped: count.nullable(),
  unseen: count.nullable(),
  blockedRate: ratio.nullable(),
  judgments: judgments.nullable(),
  violationRate: ratio.nullable(),
  group: z
    .enum([
      "drifted",
      "not-drifted",
      "no-block",
      "violated",
      "kept",
      "never-hit",
      "not-judged",
    ])
    .nullable(),
  drifted: ratio.nullable(),
  blockedAt: z.array(z.string()),
  guessed: z.number(),
  byProject: z.array(z.object({ project: z.string(), blocked: z.number() })),
  blockedEver: count.nullable(),
  violatedAt: z.array(z.string()),
  judgedAt: z.array(z.string()),
  judgedEver: count.nullable(),
  files: z.array(z.string()),
});

const next = z.enum([
  "blocked-again",
  "blocked-other",
  "success",
  "failure",
  "user-interrupted",
  "none",
  "running",
  "no-record",
]);

const nextCounts = z.array(z.object({ next, blocked: z.number() }));

const sceneWork = z
  .object({
    key: z.string(),
    name: z.string(),
    track: z.string().nullable(),
  })
  .nullable();

const scene = z.object({
  call: z.string().nullable(),
  at: z.string(),
  repo: z.string(),
  branch: z.string().nullable(),
  session: z.string().nullable(),
  project: z.string().nullable(),
  work: sceneWork,
  tool: z.string().nullable(),
  targetName: z.string().nullable(),
  guessed: z.boolean(),
  ruleValue: z.string(),
  pattern: z.string(),
  together: z.number(),
  alongside: z.number().nullable(),
  nth: z.number().nullable(),
  next,
  nextPattern: z.string().nullable(),
  after: z.enum(["fixed", "detour", "still-blocked", "unknown"]),
});

const ruleVerdict = z.object({
  call: z.string().nullable(),
  at: z.string(),
  result: judgmentCounts.keyof(),
  project: z.string().nullable(),
  work: sceneWork,
  branch: z.string().nullable(),
  places: z.array(z.string()),
});

const ruleProject = z.object({
  project: z.string(),
  judgments,
  drifted: ratio,
  file: z.string().nullable(),
  text: z.string().nullable(),
});

const piece = z.object({
  text: z.string(),
  length: z.number(),
  cut: z.boolean(),
});
const action = z.discriminatedUnion("kind", [
  z.object({ tool: z.string(), kind: z.literal("command"), command: piece }),
  z.object({
    tool: z.string(),
    kind: z.literal("write"),
    path: z.string(),
    content: piece,
  }),
  z.object({
    tool: z.string(),
    kind: z.literal("edit"),
    path: z.string(),
    before: piece,
    after: piece,
  }),
  z.object({
    tool: z.string(),
    kind: z.literal("path"),
    path: z.string(),
    range: z
      .object({
        offset: z.number().nullable(),
        limit: z.number().nullable(),
        pages: z.string().nullable(),
      })
      .nullable(),
  }),
  z.object({
    tool: z.string(),
    kind: z.literal("input"),
    path: z.string().nullable(),
    input: piece,
  }),
]);

export const rulesSchema = matching<RulesResponse>()(
  z.object({
    project: z.string().nullable(),
    days: periodDays.nullable(),
    lastDay: z.string().nullable(),
    recordedFrom,
    nextCounts,
    offListHooks: z.array(
      z.object({ name: z.string(), lines: z.number(), inTable: z.boolean() }),
    ),
    rows: z.array(row),
    judgments: z.object({ must: judgments, recommended: judgments }),
    measured,
  }),
);

export const ruleDetailSchema = matching<RuleDetailResponse>()(
  z.object({
    row,
    scenes: z.array(scene),
    byProject: z
      .array(
        z.object({
          project: z.string(),
          blocked: z.number(),
          drifted: ratio,
        }),
      )
      .nullable(),
    verdicts: z.array(ruleVerdict).nullable(),
    ruleProjects: z.array(ruleProject).nullable(),
    leftOutOfDrift: z.number().nullable(),
    pairs: z.array(z.object({ id: z.string(), together: z.number() })),
    patterns: z
      .array(z.object({ pattern: z.string(), blocked: z.number() }))
      .nullable(),
    nextCounts: nextCounts.nullable(),
    fixedAt: z.literal("unknown"),
    measured,
  }),
);

export const ruleReasonsSchema = matching<RuleReasonsResponse>()(
  z.object({
    reasons: z.array(
      z.object({ call: z.string(), place: z.string(), reason: z.string() }),
    ),
  }),
);

const actionWords = z.object({
  description: z.string().nullable(),
  speech: z.object({ text: piece, calls: z.number() }).nullable(),
});

export const sceneSourceSchema = matching<SceneSourceResponse>()(
  z.object({
    call: z.string(),
    blocked: action,
    said: z.union([piece, z.object({ none: z.literal("no-record") })]),
    next: z.union([
      action,
      z.object({ none: next.extract(["none", "user-interrupted", "running"]) }),
    ]),
    results: z.array(
      z.object({
        ruleValue: z.string(),
        next,
        nextPattern: z.string().nullable(),
      }),
    ),
    ...actionWords.shape,
  }),
);

export const statusSchema = matching<StatusResponse>()(
  z.object({
    folders: z.array(
      z.object({
        key: z.enum(["rule-log", "hook-log", "session-log", "data"]),
        setting: z.string(),
        path: z.string().nullable(),
        state: z.enum([
          "ok",
          "unset",
          "missing",
          "denied",
          "inside-repo",
          "inside-records",
        ]),
      }),
    ),
    reading: z.boolean(),
    readAt: z.string(),
    records: z.object({ known: z.number(), found: z.number().nullable() }),
    projectListFile: z.string(),
    index: z.object({
      state: z.enum(["building", "ready"]),
      readFiles: z.number(),
      totalFiles: z.number(),
      problem: z.enum(["inside-repo", "inside-records", "denied"]).nullable(),
      projects: z.array(z.string()),
    }),
  }),
);

export const projectsSchema = matching<ProjectsResponse>()(
  z.object({
    projects: z.array(
      z.object({
        key: z.string(),
        name: z.string(),
        short: z.string(),
        colorIndex: z.number().nullable(),
        lastDay: z.string().nullable(),
      }),
    ),
    measured,
  }),
);

export const foundProjectsSchema = matching<FoundProjectsResponse>()(
  z.object({
    projects: z.array(
      z.object({
        key: z.string(),
        name: z.string(),
        short: z.string(),
        folder: z.string(),
        lastDay: z.string().nullable(),
        sessions: z.number(),
        isAdded: z.boolean(),
      }),
    ),
    unknownSessions: z.number(),
    measured,
  }),
);

export const changeAddedSchema = matching<ChangeAddedResponse>()(
  z.object({ added: z.array(z.string()) }),
);

export const sessionPlacesSchema = matching<SessionPlacesResponse>()(
  z.object({
    guessed: z.array(z.object({ project: z.string(), sessions: z.number() })),
    unknown: z.object({ sessions: z.number() }),
    measured,
  }),
);

const stage = z.enum([
  "design",
  "plan",
  "implement",
  "review",
  "retro",
  "wrap-up",
]);

const dayWork = z.object({
  key: z.string(),
  name: z.string(),
  nameFrom: z.enum(["title", "track", "branch", "session"]),
  kind: z.enum(["work", "session"]),
  continuesBefore: z.boolean(),
  continuesAfter: z.boolean(),
  drifted: z.boolean(),
  unreadAgentFiles: z.number(),
  running: z.boolean(),
});

const dayAction = z.object({
  call: z.string(),
  work: z.string(),
  agent: z.string(),
  delegated: z.object({ by: z.string().nullable() }).nullable(),
  message: z.string(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  failed: z.boolean(),
  waitedForUser: z.boolean(),
  tool: z.string(),
  targetName: z.string().nullable(),
  stage: z.enum([...stage.options, "unknown", "outside"]),
  stageSource: z.enum(["delegated", "record", "carried", "none"]),
  blocks: z.array(z.object({ hook: z.string(), again: z.boolean() })),
  nextCall: z.string().nullable(),
  made: z.array(z.enum(["commit", "pr", "merge"])),
});

const dayViolation = z.object({
  work: z.string().nullable(),
  stage: stage.extract(["plan", "implement"]),
  at: z.string(),
  rule: z.string(),
});

const check = z.object({
  source: z.literal("gate"),
  name: z.string(),
  outcome: z.enum(["passed", "blocked", "skipped", "error"]),
  reason: z.string().nullable(),
  at: z.string(),
  call: z.string().nullable(),
});

export const daySchema = matching<DayResponse>()(
  z.object({
    project: z.string(),
    day: z.string(),
    hasStageRecord: z.boolean(),
    works: z.array(dayWork),
    actions: z.array(dayAction),
    instructions: z.array(z.object({ work: z.string(), at: z.string() })),
    unreadAgentFiles: z.number(),
    violations: z.array(dayViolation),
    checks: z.array(check),
    measured,
  }),
);

const blockRun = z.object({
  hook: z.string(),
  tool: z.string(),
  blocks: z.array(
    z.object({ call: z.string(), at: z.string(), again: z.boolean() }),
  ),
  end: next.exclude(["blocked-again"]),
});

const periodViolation = dayViolation.omit({ work: true });

const periodWork = dayWork.omit({ kind: true, running: true }).extend({
  track: z.string().nullable(),
  state: z.enum(["running", "merged", "ended"]),
  startedAt: z.string(),
  endedAt: z.string(),
  calledDays: z.array(z.string()),
  actions: z.number(),
  instructions: z.number(),
  commits: z.number(),
  runs: z.array(blockRun),
  violations: z.array(periodViolation),
});

export const periodSchema = matching<PeriodResponse>()(
  z.object({
    project: z.string(),
    days: periodDays,
    lastDay: z.string(),
    recordedFrom,
    works: z.array(periodWork),
    base: periodWork
      .pick({ actions: true, runs: true, violations: true })
      .extend({ sessions: z.number() }),
    unknownViolations: z.array(periodViolation),
    measured,
  }),
);

export const activitySchema = matching<ActivityResponse>()(
  z.object({
    project: z.string(),
    firstDay: z.string().nullable(),
    days: z.array(z.object({ day: z.string(), actions: count, blocks: count })),
    measured,
  }),
);

const dashboardWork = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("work"), name: z.string() }),
  z.object({ kind: z.literal("base") }),
  z.object({ kind: z.literal("no-branch") }),
]);

const dashboardProject = z.object({
  key: z.string(),
  name: z.string(),
  colorIndex: z.number().nullable(),
  lastActionAt: z.union([z.object({ value: z.string() }), noCount]),
  actions: z.union([
    z.object({
      slots: z.array(z.number()),
      activeDays: z.number(),
      works: z.number(),
      sessions: z.number(),
      lastWork: dashboardWork,
      lastDay: z.string(),
    }),
    z.object({ none: z.enum(["no-record", "counting"]) }),
    z.object({ none: z.literal("unreadable"), files: z.number() }),
  ]),
  verdicts: z.union([
    z.object({
      kept: z.number(),
      violated: z.number(),
      mostViolated: z
        .object({ rule: z.string(), violated: z.number() })
        .nullable(),
    }),
    z.object({ none: z.enum(["no-record", "unreadable", "no-harness"]) }),
  ]),
});

const stillCounting = z.object({ none: z.literal("counting") });
const noVerdict = z.object({ none: z.enum(["no-record", "unreadable"]) });

export const dashboardSchema = matching<DashboardResponse>()(
  z.object({
    days: periodDays,
    firstDay: z.string(),
    lastDay: z.string(),
    firstActionAt: z.string().nullable(),
    firstVerdictAt: z.string().nullable(),
    slotStarts: z.array(z.string()),
    slotsPerBar: z.literal([1, 24]),
    projects: z.array(dashboardProject),
    totals: z.object({
      worked: z.union([
        z.object({
          value: z.number(),
          added: z.number(),
          unread: z.number(),
        }),
        stillCounting,
      ]),
      bars: z.union([z.array(z.number()), stillCounting]),
      judged: z.union([
        z.object({ value: z.number(), listed: z.number() }),
        noVerdict,
      ]),
      verdicts: z.union([
        z.object({
          kept: z.number(),
          violated: z.number(),
          projects: z.number(),
        }),
        noVerdict,
      ]),
    }),
    measured,
  }),
);

export const workStagesSchema = matching<WorkStagesResponse>()(
  z.object({
    project: z.string(),
    work: z.string(),
    days: z.array(
      z.object({
        day: z.string(),
        startedAt: z.string(),
        endedAt: z.string(),
      }),
    ),
    starts: z.array(
      z.object({
        stage,
        at: z.string(),
        todo: z.string(),
        why: z.string(),
      }),
    ),
    measured,
  }),
);

export const actionSourceSchema = matching<ActionSourceResponse>()(
  z.object({ call: z.string(), action, ...actionWords.shape }),
);

export const changeEventSchema = matching<ChangeEvent>()(
  z.object({ projects: z.array(z.string()), listChanged: z.boolean() }),
);

export const apiErrorSchema = matching<ApiError>()(
  z.object({
    error: z.enum([
      "not-found",
      "bad-request",
      "forbidden-origin",
      "unreadable",
      "projects-unreadable",
      "projects-unsaved",
    ]),
  }),
);
