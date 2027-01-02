/**
 * 시험에 쓰는 만든 기록이다. 모든 값은 지어낸 것이다.
 *
 * `writeRecords(dir, sampleRecords(now, join(dir, "repos")))`로 한 벌을 쓴다.
 * `dir`가 운영체제의 임시 폴더 안이면 도구가 모든 세션을 시험으로 가른다.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

type RuleLogLine = {
  t: string;
  repo: string;
  session?: string;
};
type StampedLine = RuleLogLine & {
  commit: string;
  dirty: boolean;
  source: "hook" | "agent";
  harness?: string;
};
export type DenyLine = StampedLine & {
  at: "거절";
  rule: string;
  result: "거절";
  tool: string;
  cmd: string;
  detail: string;
  call?: string;
  branch?: string;
  dir?: string;
  hook?: string;
  origin?: "project";
};
export type JudgeLine = StampedLine & {
  at: "계획" | "구현" | null;
  call: string;
  branch?: string;
  nth: number;
  model: string;
  rule: string;
  result:
    | "어김"
    | "지킴"
    | "해당없음"
    | "모름"
    | "판정 없음"
    | "답 없음"
    | "모르는 id";
  where: string;
  tokens?: number;
  cache_read?: number;
};
export type LoadLine = StampedLine & {
  at: "실림" | "다시 실음";
  file: string;
  reason: string;
  trigger: string;
};
export type SignalLine = RuleLogLine & { at: string; signal: string };

export type HookLine = {
  at: string;
  repo: string;
  hook: string;
  word: string;
  ms: number;
  detail: string;
  session?: string;
  extra?: string[];
} & Partial<Record<HookContextCell, string>>;
/** 줄에 놓이는 차례다. */
const HOOK_CONTEXT_CELLS = [
  "call",
  "origin",
  "branch",
  "stage",
  "stageBy",
  "mainRepo",
  "track",
] as const;
type HookContextCell = (typeof HOOK_CONTEXT_CELLS)[number];

type SessionLine = {
  sessionId: string;
  cwd?: string;
  timestamp: string;
};
export type ToolUse = SessionLine & {
  gitBranch?: string;
  message: string;
  call: string;
  tool: string;
  input: Record<string, unknown>;
};
export type AgentText = SessionLine & {
  gitBranch?: string;
  /** 같은 응답의 말과 행동은 이 번호가 같다. */
  message: string;
  text: string;
};
export type CopiedToolUse = Pick<
  ToolUse,
  "sessionId" | "call" | "tool" | "input"
> & {
  /** 맡긴 에이전트의 호출에만 있다. */
  agentId?: string;
};
/** 커밋과 PR을 만든 명령의 결과에 가끔 있다. */
export type GitOperation =
  | { commit: { branch: string; kind: "committed"; sha: string } }
  | { pr: { action: "created" | "merged"; number: number; url: string } };
export type ToolResult = SessionLine & {
  call: string;
  failed: boolean;
  content?: string | { type: "text"; text: string }[];
  gitOperation?: GitOperation;
  backgroundTaskId?: string;
};
export type UserText = SessionLine & {
  gitBranch?: string;
  content: string | { type: "text"; text: string }[];
  isMeta?: boolean;
};
export type TrackLine = {
  t: string;
  kind: "트랙";
  repo: string;
  track: string;
  title: string;
};
export type StageLine = {
  t: string;
  kind: "단계";
  repo: string;
  track?: string;
  branch?: string;
  stage: string;
  stage_by: string;
  do: string;
  why: string;
};

export type Records = {
  ruleLog: string[];
  hookLog: string[];
  sessions: {
    project: string;
    session: string;
    lines: string[];
    subagents?: {
      agent: string;
      /** 이 에이전트를 맡긴 호출의 번호다. */
      toolUseId?: string;
      lines: string[];
    }[];
  }[];
  repos: { repo: string; ruleFiles: { name: string; text: string }[] }[];
  workLog?: string[];
};
export type RecordDirs = {
  ruleLog: string;
  hookLog: string;
  sessions: string;
  repos: string;
  /** 폴더가 아니라 파일의 경로다. `Records`에 `workLog`가 없으면 파일도 없다. */
  workLog: string;
};

const SAMPLE_REPO = "sample-repo";
const SAMPLE_SESSION = "sess-0001";
const SAMPLE_BRANCH = "feature/sample";
const SAMPLE_TRACK = "sample-track";
const SAMPLE_CALL = "toolu_sample_0001";
const SAMPLE_MONTH = "2026-12";

const ruleLogDefaults = { repo: SAMPLE_REPO, session: SAMPLE_SESSION };
const stampDefaults = { commit: "0a1b2c3", dirty: false };
const sessionDefaults = {
  sessionId: SAMPLE_SESSION,
  cwd: `/work/${SAMPLE_REPO}`,
};

export const denyLine = (over: Partial<DenyLine> = {}) =>
  JSON.stringify({
    t: "2026-12-01T10:00:00+09:00",
    ...ruleLogDefaults,
    at: "거절",
    ...stampDefaults,
    source: "hook",
    harness: "0.0.0",
    rule: "sample-guard/pattern-a",
    result: "거절",
    tool: "Bash",
    cmd: "echo",
    detail: "sample detail",
    call: SAMPLE_CALL,
    branch: SAMPLE_BRANCH,
    dir: SAMPLE_REPO,
    hook: "sample-guard",
    ...over,
  });

export const judgeLine = (over: Partial<JudgeLine> = {}) =>
  JSON.stringify({
    t: "2026-12-01T11:00:00+09:00",
    ...ruleLogDefaults,
    at: "구현",
    ...stampDefaults,
    source: "agent",
    harness: "0.0.0",
    call: "agent-sample-01",
    branch: SAMPLE_BRANCH,
    nth: 1,
    model: "sample-model",
    rule: "sample-rule-id",
    result: "어김",
    where: "sample.ts:1",
    tokens: 1000,
    ...over,
  });

export const loadLine = (over: Partial<LoadLine> = {}) =>
  JSON.stringify({
    t: "2026-12-01T09:00:00+09:00",
    ...ruleLogDefaults,
    at: "실림",
    ...stampDefaults,
    source: "hook",
    file: ".claude/rules/sample.md",
    reason: "sample reason",
    trigger: "sample.ts",
    ...over,
  });

export const signalLine = (over: Partial<SignalLine> = {}) =>
  JSON.stringify({
    t: "2026-12-01T09:30:00+09:00",
    ...ruleLogDefaults,
    at: "신호",
    signal: "sample",
    ...over,
  });

export const hookLine = (over: Partial<HookLine> = {}) => {
  const { extra = [], ...line } = {
    at: "2026-12-01T10:00:00",
    repo: SAMPLE_REPO,
    hook: "sample-guard",
    word: "blocked",
    ms: 12,
    detail: "sample detail",
    session: SAMPLE_SESSION,
    ...over,
  };
  const { at, repo, hook, word, ms, detail, session } = line;
  const context = HOOK_CONTEXT_CELLS.map((cell) => over[cell]);
  if (context.some((cell) => cell !== undefined)) {
    return [at, repo, hook, word, ms, detail, session, ...context, ...extra]
      .map((cell) => cell ?? "")
      .join("\t");
  }

  return [at, repo, hook, word, ms, detail, session, ...extra]
    .filter((cell) => cell !== undefined)
    .join("\t");
};

export const toolUse = (over: Partial<ToolUse> = {}) => {
  const { message, call, tool, input, ...line } = {
    ...sessionDefaults,
    gitBranch: SAMPLE_BRANCH,
    timestamp: "2026-12-01T01:00:00.000Z",
    message: "msg_sample_01",
    call: SAMPLE_CALL,
    tool: "Bash",
    input: { command: "echo sample" },
    ...over,
  };

  return JSON.stringify({
    type: "assistant",
    ...line,
    message: {
      id: message,
      content: [{ type: "tool_use", id: call, name: tool, input }],
    },
  });
};

export const agentText = (over: Partial<AgentText> = {}) => {
  const { message, text, ...line } = {
    ...sessionDefaults,
    gitBranch: SAMPLE_BRANCH,
    timestamp: "2026-12-01T00:59:59.000Z",
    message: "msg_sample_01",
    text: "sample words",
    ...over,
  };

  return JSON.stringify({
    type: "assistant",
    ...line,
    message: { id: message, content: [{ type: "text", text }] },
  });
};

/** 세션 기록에는 같은 호출이 시각 없는 요청 사본으로 한 번 더 실린다. */
export const copiedToolUse = (over: Partial<CopiedToolUse> = {}) => {
  const { call, tool, input, ...line } = {
    sessionId: SAMPLE_SESSION,
    call: SAMPLE_CALL,
    tool: "Bash",
    input: { command: "echo sample" },
    ...over,
  };

  return JSON.stringify({
    type: "api-request-blob",
    hash: "sample-hash",
    ...line,
    message: {
      role: "assistant",
      content: [{ type: "tool_use", id: call, name: tool, input }],
    },
  });
};

export const toolResult = (over: Partial<ToolResult> = {}) => {
  const { call, failed, content, gitOperation, backgroundTaskId, ...line } = {
    ...sessionDefaults,
    timestamp: "2026-12-01T01:00:01.000Z",
    call: SAMPLE_CALL,
    failed: true,
    ...over,
  };

  return JSON.stringify({
    type: "user",
    ...line,
    toolUseResult: { gitOperation, backgroundTaskId },
    message: {
      content: [
        { type: "tool_result", tool_use_id: call, is_error: failed, content },
      ],
    },
  });
};

/** 백그라운드로 돌린 셸 행동이 끝난 것을 알리는 줄이다. */
export const taskNotice = ({
  call = SAMPLE_CALL,
  timestamp = "2026-12-01T01:03:00.000Z",
  ...line
}: Partial<SessionLine> & { call?: string | null } = {}) =>
  JSON.stringify({
    type: "queue-operation",
    operation: "enqueue",
    sessionId: SAMPLE_SESSION,
    ...line,
    timestamp,
    content: [
      "<task-notification>",
      "<task-id>task-1</task-id>",
      ...(call === null ? [] : [`<tool-use-id>${call}</tool-use-id>`]),
      "<status>completed</status>",
      "<summary>sample summary</summary>",
      "</task-notification>",
    ].join("\n"),
  });

export const userText = (over: Partial<UserText> = {}) => {
  const { content, ...line } = {
    ...sessionDefaults,
    timestamp: "2026-12-01T01:00:05.000Z",
    content: [{ type: "text", text: "sample text" }],
    ...over,
  };

  return JSON.stringify({ type: "user", ...line, message: { content } });
};

export const trackLine = (over: Partial<TrackLine> = {}) =>
  JSON.stringify({
    t: "2026-12-01T10:00:00+09:00",
    kind: "트랙",
    repo: SAMPLE_REPO,
    track: SAMPLE_TRACK,
    title: "만든 이름",
    ...over,
  });

export const stageLine = (over: Partial<StageLine> = {}) =>
  JSON.stringify({
    t: "2026-12-01T10:00:00+09:00",
    kind: "단계",
    repo: SAMPLE_REPO,
    track: SAMPLE_TRACK,
    branch: SAMPLE_BRANCH,
    stage: "구현",
    stage_by: "script",
    do: "만든 할 일",
    why: "만든 이유",
    ...over,
  });

export const ruleFile = (
  lines: { id: string; strength: "must" | "recommended" }[],
) =>
  [
    "# 만든 규칙",
    "",
    ...lines.map(
      ({ id, strength }) =>
        `- **[${id}]** ${strength === "recommended" ? "(권함) " : ""}만든 규칙의 글이다`,
    ),
    "",
  ].join("\n");

const writeText = (file: string, text: string) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const joinLines = (lines: string[]) =>
  lines.map((line) => `${line}\n`).join("");

const monthOf = (line: string) =>
  /\d{4}-\d{2}(?=-\d{2}T)/.exec(line)?.[0] ?? SAMPLE_MONTH;

const writeByMonth = (dir: string, extension: string, lines: string[]) => {
  mkdirSync(dir, { recursive: true });
  for (const [month, monthLines] of Map.groupBy(lines, monthOf)) {
    writeText(join(dir, `${month}.${extension}`), joinLines(monthLines));
  }
};

/** 시각을 읽을 수 없는 줄은 만든 기록의 기본 달 파일에 쓴다. */
export const writeRecords = (dir: string, records: Records): RecordDirs => {
  const dirs = {
    ruleLog: join(dir, "rule-log"),
    hookLog: join(dir, "hook-log"),
    sessions: join(dir, "sessions"),
    repos: join(dir, "repos"),
    workLog: join(dir, "work-log.jsonl"),
  };

  writeByMonth(dirs.ruleLog, "jsonl", records.ruleLog);
  writeByMonth(dirs.hookLog, "tsv", records.hookLog);

  mkdirSync(dirs.sessions, { recursive: true });
  for (const { project, session, lines, subagents = [] } of records.sessions) {
    const path = join(dirs.sessions, project, session);
    writeText(`${path}.jsonl`, joinLines(lines));
    for (const { agent, toolUseId, lines: agentLines } of subagents) {
      const agentPath = join(path, "subagents", `agent-${agent}`);
      writeText(`${agentPath}.jsonl`, joinLines(agentLines));
      if (toolUseId !== undefined) {
        writeText(
          `${agentPath}.meta.json`,
          JSON.stringify({
            agentType: "sample",
            description: "sample",
            toolUseId,
          }),
        );
      }
    }
  }

  mkdirSync(dirs.repos, { recursive: true });
  for (const { repo, ruleFiles } of records.repos) {
    for (const { name, text } of ruleFiles) {
      writeText(join(dirs.repos, repo, ".claude", "rules", name), text);
    }
  }

  if (records.workLog) writeText(dirs.workLog, joinLines(records.workLog));

  return dirs;
};

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export const localSeconds = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * MINUTE_MS)
    .toISOString()
    .slice(0, 19);

export const localSecondsWithOffset = (date: Date) => {
  const offset = -date.getTimezoneOffset();
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = pad(Math.floor(Math.abs(offset) / 60));
  const minutes = pad(Math.abs(offset) % 60);

  return `${localSeconds(date)}${offset < 0 ? "-" : "+"}${hours}:${minutes}`;
};

type SessionPlan = { session: string; cwd: string; startMs: number };
type BlockedCall = { rule: string; hook?: string };
type BlockedScene = SessionPlan & {
  /** 없으면 훅 기록에 줄을 남기지 않는다. */
  hookLogName?: string;
  /** 안쪽 배열 하나가 한 메시지에서 같이 부른 호출들이다. */
  messages: BlockedCall[][];
};
type SessionCall = { call: string; failed: boolean };
type SceneRecords = Pick<Records, "ruleLog" | "hookLog" | "sessions">;

const sessionLines = (
  { session, cwd }: SessionPlan,
  message: string,
  calls: SessionCall[],
  atMs: number,
) => {
  const line = { sessionId: session, cwd };

  return [
    ...calls.map(({ call }) =>
      toolUse({
        ...line,
        timestamp: new Date(atMs).toISOString(),
        message,
        call,
      }),
    ),
    ...calls.map(({ call, failed }) =>
      toolResult({
        ...line,
        timestamp: new Date(atMs + 1000).toISOString(),
        call,
        failed,
      }),
    ),
  ];
};

const sessionFile = (plan: SessionPlan, middle: string[], endMs: number) => ({
  project: SAMPLE_REPO,
  session: plan.session,
  lines: [
    userText({
      sessionId: plan.session,
      cwd: plan.cwd,
      timestamp: new Date(plan.startMs).toISOString(),
    }),
    ...middle,
    ...sessionLines(
      plan,
      `msg_${plan.session}_end`,
      [{ call: `toolu_${plan.session}_end`, failed: false }],
      endMs,
    ),
  ],
});

const blockedScene = (scene: BlockedScene): SceneRecords => {
  const { session, startMs, hookLogName, messages } = scene;
  const turns = messages.map((calls, turn) => ({
    message: `msg_${session}_${turn + 1}`,
    atMs: startMs + (turn + 1) * MINUTE_MS,
    calls: calls.map((blocked, index) => ({
      ...blocked,
      call: `toolu_${session}_${turn + 1}_${index + 1}`,
    })),
  }));

  return {
    ruleLog: turns.flatMap(({ atMs, calls }) =>
      calls.map(({ call, rule, hook }) =>
        denyLine({
          t: localSecondsWithOffset(new Date(atMs)),
          session,
          call,
          rule,
          hook,
        }),
      ),
    ),
    hookLog: turns.flatMap(({ atMs, calls }) =>
      hookLogName === undefined
        ? []
        : calls.map(() =>
            hookLine({
              at: localSeconds(new Date(atMs)),
              hook: hookLogName,
              session,
            }),
          ),
    ),
    sessions: [
      sessionFile(
        scene,
        turns.flatMap(({ message, atMs, calls }) =>
          sessionLines(
            scene,
            message,
            calls.map(({ call }) => ({ call, failed: true })),
            atMs,
          ),
        ),
        startMs + (turns.length + 1) * MINUTE_MS,
      ),
    ],
  };
};

const blockedBesideOtherCalls = (plan: SessionPlan): SceneRecords => {
  const { session, startMs } = plan;
  const togetherMs = startMs + MINUTE_MS;
  const nextMs = togetherMs + MINUTE_MS;
  const blocked = { call: `toolu_${session}_1_1`, hook: "beside-guard" };
  const succeeded = `toolu_${session}_1_2`;
  const blockedByOther = { call: `toolu_${session}_1_3`, hook: "other-guard" };
  const blocks = [blocked, blockedByOther];

  return {
    ruleLog: blocks.map(({ call, hook }) =>
      denyLine({
        t: localSecondsWithOffset(new Date(togetherMs)),
        session,
        call,
        rule: `${hook}/pattern-a`,
        hook,
      }),
    ),
    hookLog: blocks.map(({ hook }) =>
      hookLine({ at: localSeconds(new Date(togetherMs)), hook, session }),
    ),
    sessions: [
      sessionFile(
        plan,
        [
          ...sessionLines(
            plan,
            `msg_${session}_1`,
            [
              { call: blocked.call, failed: true },
              { call: succeeded, failed: false },
              { call: blockedByOther.call, failed: true },
            ],
            togetherMs,
          ),
          ...sessionLines(
            plan,
            `msg_${session}_2`,
            [{ call: `toolu_${session}_2_1`, failed: true }],
            nextMs,
          ),
        ],
        nextMs + MINUTE_MS,
      ),
    ],
  };
};

const blockedInSubagent = (plan: SessionPlan): SceneRecords => {
  const { session, startMs } = plan;
  const minute = (count: number) => startMs + count * MINUTE_MS;
  const inParent = `toolu_${session}_1_1`;
  const inSubagent = [`toolu_${session}_a1_1`, `toolu_${session}_a1_2`];
  const hook = "subagent-guard";
  const denies = [
    { call: inParent, atMs: minute(1) },
    ...inSubagent.map((call) => ({ call, atMs: minute(2) })),
  ];

  return {
    ruleLog: denies.map(({ call, atMs }) =>
      denyLine({
        t: localSecondsWithOffset(new Date(atMs)),
        session,
        call,
        rule: `${hook}/pattern-a`,
        hook,
      }),
    ),
    hookLog: denies.map(({ atMs }) =>
      hookLine({ at: localSeconds(new Date(atMs)), hook, session }),
    ),
    sessions: [
      {
        ...sessionFile(
          plan,
          sessionLines(
            plan,
            `msg_${session}_1`,
            [{ call: inParent, failed: true }],
            minute(1),
          ),
          minute(3),
        ),
        subagents: [
          {
            agent: "a",
            lines: [
              ...sessionLines(
                plan,
                `msg_${session}_a1`,
                inSubagent.map((call) => ({ call, failed: true })),
                minute(2),
              ),
              ...sessionLines(
                plan,
                `msg_${session}_a2`,
                [{ call: `toolu_${session}_a2_1`, failed: true }],
                minute(4),
              ),
            ],
          },
          {
            agent: "b",
            lines: sessionLines(
              plan,
              `msg_${session}_b1`,
              [{ call: `toolu_${session}_b1_1`, failed: false }],
              minute(3),
            ),
          },
        ],
      },
    ],
  };
};

const judgedRules = (plan: SessionPlan): SceneRecords => {
  const judged = [
    { call: "agent-judge-01", rule: "sample-mixed", result: "어김" },
    { call: "agent-judge-02", rule: "sample-mixed", result: "지킴" },
    { call: "agent-judge-03", rule: "sample-kept", result: "지킴" },
  ] as const;

  return {
    ruleLog: judged.map((line, index) =>
      judgeLine({
        ...line,
        t: localSecondsWithOffset(
          new Date(plan.startMs + (index + 1) * MINUTE_MS),
        ),
        session: plan.session,
      }),
    ),
    hookLog: [],
    sessions: [
      sessionFile(plan, [], plan.startMs + (judged.length + 1) * MINUTE_MS),
    ],
  };
};

const hookLogOnlyScene = (
  plan: SessionPlan,
  ran: Pick<HookLine, "hook" | "word">[],
): SceneRecords => ({
  ruleLog: [],
  hookLog: ran.map((line, index) =>
    hookLine({
      ...line,
      at: localSeconds(new Date(plan.startMs + (index + 1) * MINUTE_MS)),
      session: plan.session,
    }),
  ),
  sessions: [
    sessionFile(plan, [], plan.startMs + (ran.length + 1) * MINUTE_MS),
  ],
});

export const sampleRecords = (now: Date, reposDir: string): Records => {
  const plan = (session: string, daysAgo: number): SessionPlan => ({
    session,
    cwd: join(reposDir, SAMPLE_REPO),
    startMs: now.getTime() - daysAgo * DAY_MS,
  });

  const twoDetailsInOneMessage = blockedScene({
    ...plan("sess-0005", 5),
    hookLogName: "together-guard",
    messages: [
      [
        { rule: "together-guard/pattern-a", hook: "together-guard" },
        { rule: "together-guard/pattern-b", hook: "together-guard" },
      ],
    ],
  });
  const detailThenBareName = blockedScene({
    ...plan("sess-0004", 4),
    hookLogName: "bare-guard",
    messages: [[{ rule: "bare-guard/pattern-a" }], [{ rule: "bare-guard" }]],
  });
  const unknownHook = blockedScene({
    ...plan("sess-0003", 3),
    messages: [
      [{ rule: "lone-pattern-a" }],
      [{ rule: "lone-pattern-a" }],
      [{ rule: "lone-pattern-a" }],
      [{ rule: "lone-pattern-b" }],
      [{ rule: "lone-pattern-b" }],
    ],
  });
  const bareNameAndTwoDetails = blockedScene({
    ...plan("sess-0002", 2),
    hookLogName: "detail-guard",
    messages: [
      [{ rule: "detail-guard" }],
      [{ rule: "detail-guard/pattern-a" }],
      [{ rule: "detail-guard/pattern-b" }],
    ],
  });
  const blockedAgainInSession = blockedScene({
    ...plan("sess-0001", 1),
    hookLogName: "repeat-guard",
    messages: [
      [{ rule: "repeat-guard/pattern-a", hook: "repeat-guard" }],
      [{ rule: "repeat-guard/pattern-a", hook: "repeat-guard" }],
    ],
  });

  const offListHooks = hookLogOnlyScene(plan("sess-0008", 8), [
    { hook: "rule-log-observe", word: "pass" },
    { hook: "rule-log-observe", word: "pass" },
    { hook: "rule-log-judge", word: "error" },
    { hook: "auto-format", word: "formatted" },
    { hook: "auto-format", word: "formatted" },
    { hook: "rule-log-sample", word: "error" },
  ]);
  const hooksWithoutBlocks = hookLogOnlyScene(plan("sess-0007", 7), [
    { hook: "skipping-hook", word: "skip" },
    { hook: "skipping-hook", word: "nofile" },
    { hook: "passing-hook", word: "pass" },
    { hook: "passing-hook", word: "pass" },
  ]);

  const scenes = [
    blockedBesideOtherCalls(plan("sess-0009", 9)),
    blockedInSubagent(plan("sess-0010", 6)),
    offListHooks,
    hooksWithoutBlocks,
    judgedRules(plan("sess-0006", 6)),
    twoDetailsInOneMessage,
    detailThenBareName,
    unknownHook,
    bareNameAndTwoDetails,
    blockedAgainInSession,
  ];

  return {
    ruleLog: scenes.flatMap(({ ruleLog }) => ruleLog),
    hookLog: scenes.flatMap(({ hookLog }) => hookLog),
    sessions: scenes.flatMap(({ sessions }) => sessions),
    repos: [
      {
        repo: SAMPLE_REPO,
        ruleFiles: [
          {
            name: "sample.md",
            text: ruleFile([
              { id: "sample-mixed", strength: "must" },
              { id: "sample-kept", strength: "recommended" },
              { id: "sample-no-record", strength: "must" },
            ]),
          },
        ],
      },
    ],
  };
};
