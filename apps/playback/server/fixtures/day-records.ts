/**
 * 타임라인의 하루를 시험하는 만든 기록이다. 모든 값은 지어낸 것이다.
 *
 * 고른 하루는 `recordedDay(now)`, 곧 `now`의 전날이다. 언제 돌려도 하루가 다 지난 뒤라 내용이 같다.
 * 작업 폴더에 `.git`은 만들지 않는다. 한 프로젝트의 세션은 모두 같은 폴더에서 돈다.
 */
import { join } from "node:path";
import {
  copiedToolUse,
  denyLine,
  type GitOperation,
  hookLine,
  judgeLine,
  localSeconds,
  localSecondsWithOffset,
  type Records,
  ruleFile,
  stageLine,
  toolResult,
  toolUse,
  trackLine,
  userText,
} from "./records.ts";

type Stage =
  "설계" | "계획" | "구현" | "리뷰" | "회고" | "마무리" | "모름" | "단계 밖";
type StageBy = "script" | "command" | "moved" | "conflict" | "";
/** `Grep`에는 훅이 돌지 않아 훅 기록 줄이 없다. */
type Tool = "Read" | "Edit" | "Write" | "Bash" | "Grep" | "Agent";
type Shell = {
  command: string;
  isFailed?: boolean;
  gitOperation?: GitOperation;
};
type Turn = {
  stage: Stage;
  stageBy: StageBy;
  /** 한 메시지에서 같이 부른 도구들이다. */
  tools: Tool[];
  blockedBy?: string;
  isAsked?: boolean;
  isCopied?: boolean;
  /** 없으면 `Bash`는 아무것도 만들지 않는 명령이다. */
  shell?: Shell;
  delegated?: Delegated;
};
type Delegated = {
  agent: string;
  turns: Turn[];
  /** 맡긴 쪽이 끝나기를 기다리지 않고 이어서 일한다. */
  isBackground: boolean;
};
type Plan = {
  repo: string;
  session: string;
  branch: string;
  track: string;
  /** 고른 하루의 0시부터 센 초다. 앞날이면 0보다 작다. */
  startSecond: number;
  /** 고른 하루 앞의 훅 기록 줄에도 부른 번호 뒤의 칸을 적는다. */
  hasCellsBeforeDay?: boolean;
  turns: Turn[];
};
type Work = Plan & { cwd: string; dayStartMs: number };
type Action = {
  turn: Turn;
  tool: Tool;
  call: string;
  message: string;
  startMs: number;
  endMs: number;
};
type Agent = { agent: string; toolUseId: string; actions: Action[] };

const PICKED_REPO = "sample-shop";
const OTHER_REPO = "sample-notes";
const NAMED_TRACK = "cart-total";
const NAMED_BRANCH = "feature/cart-total";
const UNKNOWN_TRACK = "모름";

const SECOND_MS = 1000;
const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const SECONDS_BETWEEN_TURNS = [40, 90, 200, 25, 150];
const SECONDS_BETWEEN_AGENT_TURNS = [15, 35, 20];
const SECONDS_BEFORE_AGENT_STARTS = 5;
const RUN_SECONDS: Record<Tool, number> = {
  Read: 1,
  Edit: 1,
  Write: 2,
  Bash: 12,
  Grep: 1,
  Agent: 2,
};

export const recordedDay = (now: Date) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

const turn = (
  stage: Stage,
  tools: Tool[],
  over: Partial<Omit<Turn, "stage" | "tools">> = {},
): Turn => ({ stage, stageBy: "script", tools, ...over });

const FOUR_DAYS_BEFORE: Plan = {
  repo: PICKED_REPO,
  session: "day-0006",
  branch: NAMED_BRANCH,
  track: NAMED_TRACK,
  startSecond: -4 * DAY + 10 * HOUR,
  hasCellsBeforeDay: true,
  turns: [turn("설계", ["Read"], { isAsked: true }), turn("설계", ["Write"])],
};

const TWO_DAYS_BEFORE: Plan = {
  repo: PICKED_REPO,
  session: "day-0007",
  branch: NAMED_BRANCH,
  track: NAMED_TRACK,
  startSecond: -2 * DAY + 10 * HOUR,
  hasCellsBeforeDay: true,
  turns: [turn("계획", ["Read"], { isAsked: true }), turn("계획", ["Write"])],
};

const CROSSING_MIDNIGHT: Plan = {
  repo: PICKED_REPO,
  session: "day-0001",
  branch: NAMED_BRANCH,
  track: NAMED_TRACK,
  startSecond: -10 * MINUTE,
  turns: [
    turn("계획", ["Read"], { isAsked: true }),
    turn("계획", ["Read", "Read"]),
    turn("계획", ["Write"]),
    turn("구현", ["Edit"]),
    turn("구현", ["Bash"]),
    turn("구현", ["Edit"]),
    turn("구현", ["Read", "Read"], { isAsked: true }),
    turn("구현", ["Grep"]),
    turn("구현", ["Edit"], { isCopied: true }),
    turn("구현", ["Bash"]),
    turn("구현", ["Edit"], { blockedBy: "sample-name-guard" }),
    turn("구현", ["Edit"], { blockedBy: "sample-name-guard" }),
    turn("구현", ["Edit"]),
    turn("구현", ["Bash"]),
    turn("구현", ["Agent"], {
      delegated: {
        agent: "builder",
        isBackground: true,
        turns: [
          turn("리뷰", ["Read", "Read"]),
          turn("리뷰", ["Edit"]),
          turn("리뷰", ["Bash"], { blockedBy: "sample-scope-guard" }),
          turn("리뷰", ["Bash"]),
          turn("리뷰", ["Read"]),
        ],
      },
    }),
    turn("구현", ["Read"]),
    turn("구현", ["Edit", "Edit"]),
    turn("리뷰", ["Read", "Read", "Read"], { stageBy: "command" }),
    turn("리뷰", ["Bash"], { stageBy: "command" }),
    turn("리뷰", ["Edit"], { stageBy: "command" }),
    turn("회고", ["Read"]),
    turn("회고", ["Write"]),
    turn("마무리", ["Bash"], { isAsked: true }),
    turn("마무리", ["Bash"]),
    turn("마무리", ["Bash"]),
    turn("마무리", ["Bash"], {
      shell: { command: "git commit -m sample", isFailed: true },
    }),
    turn("마무리", ["Bash"], { shell: { command: "git commit -m sample" } }),
    turn("마무리", ["Bash"], {
      shell: {
        command: "git commit -m sample",
        gitOperation: {
          commit: { branch: "feature/a", kind: "committed", sha: "0000000" },
        },
      },
    }),
    turn("마무리", ["Bash"], {
      shell: {
        command: "gh pr create --title sample --body sample",
        gitOperation: {
          pr: {
            action: "created",
            number: 7,
            url: "https://example.com/pr/7",
          },
        },
      },
    }),
  ],
};

const BRANCH_ONLY: Plan = {
  repo: PICKED_REPO,
  session: "day-0002",
  branch: "feature/search-box",
  track: UNKNOWN_TRACK,
  startSecond: 25 * MINUTE,
  turns: [
    turn("설계", ["Read"], { isAsked: true }),
    turn("설계", ["Read", "Grep"]),
    turn("설계", ["Write"]),
    turn("설계", ["Edit"]),
    turn("계획", ["Read"], { stageBy: "moved" }),
    turn("계획", ["Agent"], {
      delegated: {
        agent: "finder",
        isBackground: false,
        turns: [
          turn("계획", ["Grep", "Grep"]),
          turn("계획", ["Read", "Read"]),
          turn("계획", ["Read"]),
          turn("계획", ["Bash"]),
        ],
      },
    }),
    turn("계획", ["Write"]),
    turn("구현", ["Edit"], { isAsked: true }),
    turn("구현", ["Edit"]),
    turn("구현", ["Bash"]),
    turn("구현", ["Read", "Read"]),
    turn("구현", ["Edit"]),
    turn("구현", ["Bash"]),
    turn("구현", ["Edit"]),
    turn("구현", ["Bash"]),
  ],
};

const PHASE_BRANCH: Plan = {
  repo: PICKED_REPO,
  session: "day-0003",
  branch: "feature/stock-alert--be",
  track: UNKNOWN_TRACK,
  startSecond: 70 * MINUTE,
  turns: [
    turn("모름", ["Read"], { stageBy: "", isAsked: true }),
    turn("모름", ["Read"], { stageBy: "" }),
    turn("구현", ["Edit"], { stageBy: "conflict" }),
    turn("구현", ["Bash"], { stageBy: "conflict" }),
    turn("구현", ["Edit"]),
    turn("구현", ["Bash"]),
    turn("구현", ["Edit", "Edit"]),
    turn("구현", ["Bash"]),
  ],
};

const BASE_BRANCH_SESSION: Plan = {
  repo: PICKED_REPO,
  session: "day-0004",
  branch: "main",
  track: UNKNOWN_TRACK,
  startSecond: 78 * MINUTE,
  turns: [
    turn("단계 밖", ["Bash"], { stageBy: "", isAsked: true }),
    turn("단계 밖", ["Read", "Read"], { stageBy: "" }),
    turn("단계 밖", ["Grep"], { stageBy: "" }),
    turn("단계 밖", ["Bash"], { stageBy: "" }),
    turn("단계 밖", ["Edit"], { stageBy: "" }),
    turn("단계 밖", ["Bash"], { stageBy: "" }),
  ],
};

const SAME_TRACK_IN_OTHER_REPO: Plan = {
  repo: OTHER_REPO,
  session: "day-0005",
  branch: NAMED_BRANCH,
  track: NAMED_TRACK,
  startSecond: 30 * MINUTE,
  turns: [
    turn("구현", ["Read"], { isAsked: true }),
    turn("구현", ["Edit"]),
    turn("구현", ["Bash"]),
    turn("마무리", ["Bash"]),
  ],
};

const PLANS = [
  FOUR_DAYS_BEFORE,
  TWO_DAYS_BEFORE,
  CROSSING_MIDNIGHT,
  BRANCH_ONLY,
  PHASE_BRANCH,
  BASE_BRANCH_SESSION,
  SAME_TRACK_IN_OTHER_REPO,
];

const lastEndOf = (actions: Action[]) =>
  Math.max(...actions.map(({ endMs }) => endMs));

const scheduleTurns = (
  id: string,
  turns: Turn[],
  startMs: number,
  secondsBetween: number[],
) => {
  const actions: Action[] = [];
  const agents: Agent[] = [];
  let atMs = startMs;

  for (const [index, planned] of turns.entries()) {
    const called = planned.tools.map((tool, position): Action => ({
      turn: planned,
      tool,
      call: `toolu_${id}_${index + 1}_${position + 1}`,
      message: `msg_${id}_${index + 1}`,
      startMs: atMs,
      endMs: atMs + RUN_SECONDS[tool] * SECOND_MS,
    }));
    const agent = planned.delegated && scheduleAgent(planned.delegated, called);
    if (agent) agents.push(agent);
    const own =
      agent && !planned.delegated?.isBackground
        ? called.map((action) => ({
            ...action,
            endMs: lastEndOf(agent.actions) + SECOND_MS,
          }))
        : called;
    actions.push(...own);

    const between = secondsBetween[index % secondsBetween.length] ?? 0;
    atMs = lastEndOf(own) + between * SECOND_MS;
  }

  return { actions, agents };
};

const scheduleAgent = (
  { agent, turns }: Delegated,
  [delegating]: Action[],
): Agent => {
  if (!delegating) throw new Error("맡긴 호출이 없다");
  const { actions } = scheduleTurns(
    `${delegating.call.replace("toolu_", "")}_${agent}`,
    turns,
    delegating.startMs + SECONDS_BEFORE_AGENT_STARTS * SECOND_MS,
    SECONDS_BETWEEN_AGENT_TURNS,
  );

  return { agent, toolUseId: delegating.call, actions };
};

const inputOf = (
  { tool, turn: { shell } }: Action,
  cwd: string,
): Record<string, unknown> => {
  switch (tool) {
    case "Bash":
      return { command: shell?.command ?? "echo sample" };
    case "Grep":
      return { pattern: "sample", path: join(cwd, "src") };
    case "Agent":
      return { description: "sample", prompt: "sample" };
    default:
      return { file_path: join(cwd, "src", "sample.ts") };
  }
};

const isoOf = (ms: number) => new Date(ms).toISOString();

const sessionLinesOf = (
  { session, cwd, branch }: Work,
  actions: Action[],
): string[] => {
  const line = { sessionId: session, cwd };
  const timed = [...Map.groupBy(actions, ({ message }) => message).values()]
    .flatMap((together) => {
      const [first] = together;
      const asked = first?.turn.isAsked
        ? [
            {
              atMs: first.startMs - 10 * SECOND_MS,
              text: (timestamp: string) =>
                userText({ ...line, gitBranch: branch, timestamp }),
            },
          ]
        : [];

      return [
        ...asked,
        ...together.flatMap((action) => {
          const {
            turn: { isCopied },
            tool,
            call,
            message,
            startMs,
          } = action;
          const used = { call, tool, input: inputOf(action, cwd) };

          return [
            {
              atMs: startMs,
              text: (timestamp: string) =>
                toolUse({
                  ...line,
                  ...used,
                  gitBranch: branch,
                  message,
                  timestamp,
                }),
            },
            ...(isCopied
              ? [
                  {
                    atMs: startMs,
                    text: () => copiedToolUse({ sessionId: session, ...used }),
                  },
                ]
              : []),
          ];
        }),
        ...together.map(({ turn: { blockedBy, shell }, call, endMs }) => ({
          atMs: endMs,
          text: (timestamp: string) =>
            toolResult({
              ...line,
              timestamp,
              call,
              failed: blockedBy !== undefined || shell?.isFailed === true,
              content: blockedBy ? `[${blockedBy}] 막음: 만든 까닭` : "sample",
              gitOperation: shell?.gitOperation,
            }),
        })),
      ];
    })
    .toSorted((a, b) => a.atMs - b.atMs);

  return timed.map(({ atMs, text }) => text(isoOf(atMs)));
};

const hookLinesOf = (work: Work, actions: Action[]) =>
  actions
    .filter(({ tool }) => tool !== "Grep")
    .map(({ turn: { stage, stageBy, blockedBy }, call, startMs }) => {
      const isOldLine =
        startMs < work.dayStartMs && work.hasCellsBeforeDay !== true;

      return hookLine({
        at: localSeconds(new Date(startMs)),
        repo: work.repo,
        hook: blockedBy ?? "sample-guard",
        word: blockedBy ? "blocked" : "pass",
        session: work.session,
        ...(isOldLine
          ? {}
          : {
              call,
              branch: work.branch,
              stage,
              stageBy,
              mainRepo: work.repo,
              track: work.track,
            }),
      });
    });

const denyLinesOf = ({ repo, session, branch }: Work, actions: Action[]) =>
  actions.flatMap(({ turn: { blockedBy }, tool, call, startMs }) =>
    blockedBy === undefined
      ? []
      : denyLine({
          t: localSecondsWithOffset(new Date(startMs)),
          repo,
          session,
          rule: `${blockedBy}/pattern-a`,
          tool,
          call,
          branch,
          dir: repo,
          hook: blockedBy,
        }),
  );

const recordsOf = (work: Work) => {
  const { actions, agents } = scheduleTurns(
    work.session,
    work.turns,
    work.dayStartMs + work.startSecond * SECOND_MS,
    SECONDS_BETWEEN_TURNS,
  );
  const all = [...actions, ...agents.flatMap((agent) => agent.actions)];

  return {
    ruleLog: denyLinesOf(work, all),
    hookLog: hookLinesOf(work, all).toSorted(),
    session: {
      project: work.repo,
      session: work.session,
      lines: sessionLinesOf(work, actions),
      subagents: agents.map(({ actions: agentActions, ...agent }) => ({
        ...agent,
        lines: sessionLinesOf(work, agentActions),
      })),
    },
  };
};

const timeInDay = (dayStartMs: number, minute: number) =>
  localSecondsWithOffset(new Date(dayStartMs + minute * MINUTE * SECOND_MS));

const violationsOf = (dayStartMs: number) => {
  const inWork = {
    t: timeInDay(dayStartMs, 18),
    repo: PICKED_REPO,
    session: "day-0001",
    branch: NAMED_BRANCH,
    call: "agent-day-judge-01",
  };

  return [
    judgeLine({ ...inWork, rule: "sample-day-rule" }),
    judgeLine({ ...inWork, rule: "sample-day-name-rule" }),
    judgeLine({
      t: timeInDay(dayStartMs, 80),
      repo: PICKED_REPO,
      session: "day-0004",
      branch: "feature/no-such-work",
      call: "agent-day-judge-02",
      at: "계획",
      rule: "sample-day-rule",
    }),
  ];
};

const workLogOf = (dayStartMs: number) => {
  const work = { repo: PICKED_REPO, track: NAMED_TRACK };
  const firstMinute = (-4 * DAY + 10 * HOUR) / MINUTE;
  const stages = [
    {
      stage: "설계",
      minute: firstMinute,
      do: "합계의 뜻을 정한다",
      why: "합계가 화면마다 다르다",
    },
    {
      stage: "계획",
      minute: (-2 * DAY + 10 * HOUR) / MINUTE,
      do: "고칠 차례를 적는다",
      why: "한 번에 고치면 어디서 틀렸는지 모른다",
    },
    {
      stage: "계획",
      minute: -10,
      do: "합계의 식을 나눈다",
      why: "나눈 식은 따로 시험할 수 있다",
    },
    {
      stage: "구현",
      minute: -4,
      do: "합계의 식을 고친다",
      why: "할인이 두 번 빠진다",
    },
    { stage: "리뷰", minute: 25, do: "고친 식을 다시 본다", why: "이유 없음" },
    {
      stage: "마무리",
      minute: 35,
      do: "고친 것을 올린다",
      why: "고친 식을 쓰게 한다",
    },
  ];
  const timeOf = (minute: number) => timeInDay(dayStartMs, minute);

  return [
    trackLine({
      ...work,
      t: timeOf(firstMinute - 1),
      title: "장바구니 합계 고치기",
    }),
    ...stages.map(({ minute, ...stage }) =>
      stageLine({
        ...work,
        ...stage,
        t: timeOf(minute),
        branch: NAMED_BRANCH,
      }),
    ),
  ];
};

export const dayRecords = (now: Date, reposDir: string): Records => {
  const dayStartMs = recordedDay(now).getTime();
  const works = PLANS.map((plan) =>
    recordsOf({ ...plan, cwd: join(reposDir, plan.repo), dayStartMs }),
  );
  const rules = ruleFile([
    { id: "sample-day-rule", strength: "must" },
    { id: "sample-day-name-rule", strength: "must" },
  ]);

  return {
    ruleLog: [
      ...works.flatMap(({ ruleLog }) => ruleLog),
      ...violationsOf(dayStartMs),
    ],
    hookLog: works.flatMap(({ hookLog }) => hookLog),
    sessions: works.map(({ session }) => session),
    repos: [PICKED_REPO, OTHER_REPO].map((repo) => ({
      repo,
      ruleFiles: [{ name: "sample.md", text: rules }],
    })),
    workLog: workLogOf(dayStartMs),
  };
};
