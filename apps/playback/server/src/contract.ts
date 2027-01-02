export type Count = { value: number } | { none: NoCountKey };
export type NoCountKey = "no-record" | "counting" | "unreadable";
export type Ratio = { part: number; whole: number } | { none: NoCountKey };
/** `from` · `to`는 센 기록의 첫 줄과 마지막 줄의 시각이다. */
export type Measured = {
  from: string | null;
  to: string | null;
  readAt: string;
};

export type StatusKey =
  | "harm-heavy"
  | "again-in-session"
  | "again-across-sessions"
  | "measuring-after-fix"
  | "awaiting-judgment"
  | "never-hit"
  | "nothing-to-see"
  | "no-record"
  | "watching";
export type ReasonKey =
  | Exclude<StatusKey, "watching">
  | "watching-errors-only"
  | "watching-loaded-only"
  | "watching-unknown-only"
  | "watching-other";
export type StatusReason = { key: ReasonKey; n: number | null };

/** `hook-outside`는 하네스의 것이 아닌 훅을 모은 줄이다. */
export type RowKind = "rule" | "hook" | "hook-outside" | "hook-unknown";
/** 막혔고 어긋난 작업이 있음 · 막혔고 어긋난 작업이 없음 · 막음이 없음이다. */
export type HookGroup = "drifted" | "not-drifted" | "no-block";
/** 위반이 있음 · 위반 없이 지킴이 있음 · 해당 없음이나 모름뿐임 · 판정이 없음이다. */
export type RuleGroup = "violated" | "kept" | "never-hit" | "not-judged";
export type Strength = "must" | "recommended";
export type JudgmentCounts = {
  violated: number;
  kept: number;
  notApplicable: number;
  unknown: number;
};
/** 셀 판정이 한 줄도 없으면 `none`이다. 수로 낸 0은 센 0이다. */
export type Judgments = JudgmentCounts | { none: NoCountKey };

/** `hook-outside`와 `hook-unknown` 줄은 `id`가 빈 글자이고 `status` · `reason` · `group` · `drifted`가 `null`이다. */
export type RuleRow = {
  kind: RowKind;
  id: string;
  /** 글 규칙만 값이 있다. */
  strength: Strength | null;
  status: StatusKey | null;
  reason: StatusReason | null;
  blocked: Count;
  againInSession: Count;
  sessions: Count;
  /** `ran` · `skipped` · `unseen` · `blockedRate`는 글 규칙이면 `null`이다. */
  ran: Count | null;
  skipped: Count | null;
  unseen: Count | null;
  blockedRate: Ratio | null;
  /** `judgments`와 `violationRate`는 글 규칙만 값이 있다. */
  judgments: Judgments | null;
  /** `part`는 어김, `whole`은 어김과 지킴의 합이다. 판정이 모두 해당 없음이나 모름이면 둘 다 0이다. */
  violationRate: Ratio | null;
  group: HookGroup | RuleGroup | null;
  /** 훅이면 `part`는 이 훅에 또 막힌 작업, `whole`은 고른 기간에 이 훅이 돈 작업이다. 글 규칙이면 작업이 아니라 브랜치로 센다. `part`는 위반한 브랜치, `whole`은 위반이나 지킴 판정이 있는 브랜치다. */
  drifted: Ratio | null;
  /** 막음마다 하나이고 이른 것부터다. `blocked`의 수와 길이가 같다. */
  blockedAt: string[];
  /** 안내 글로 훅을 가른 막음의 수다. `blocked`에 든다. */
  guessed: number;
  /** 막음이 많은 것부터이고 0은 없다. `project`는 `ProjectRow`의 `key`다. */
  byProject: { project: string; blocked: number }[];
  /** 훅만 값이 있다. 고른 기간 밖까지 읽은 기록 전체의 막음이다. */
  blockedEver: Count | null;
  /** 글 규칙만 채운다. 한 번 부른 판정마다 하나이고 이른 것부터다. `violatedAt`의 길이는 `judgments.violated`와 같다. */
  violatedAt: string[];
  /** 글 규칙만 채운다. 위반이 아닌 판정도 든다. */
  judgedAt: string[];
  /** 글 규칙만 값이 있다. 고른 기간 밖까지 읽은 기록 전체의 판정이다. */
  judgedEver: Count | null;
  /** 글 규칙만 채운다. 규칙이 있는 파일의 이름이고 겹치지 않는다. */
  files: string[];
};
/** `NextKey`를 적은 차례이고 0인 결과는 없다. */
export type NextCounts = { next: NextKey; blocked: number }[];
export type RulesResponse = {
  /** `project` · `days` · `lastDay`는 쿼리로 받은 값이다. `null`이면 모든 프로젝트이고 읽은 기록 전체다. */
  project: string | null;
  days: PeriodDays | null;
  lastDay: string | null;
  recordedFrom: PeriodResponse["recordedFrom"];
  /** 모든 훅 줄의 합이다. */
  nextCounts: NextCounts;
  /** `inTable`은 서버의 이름 표에 있는 훅이면 `true`, `rule-log-`로 시작하는 이름이라 뺐으면 `false`다. 고른 프로젝트와 기간을 따르지 않고, 추가한 프로젝트의 모든 기록에서 센다. */
  offListHooks: { name: string; lines: number; inTable: boolean }[];
  rows: RuleRow[];
  judgments: { must: Judgments; recommended: Judgments };
  measured: Measured;
};

export type NextKey =
  | "blocked-again"
  | "blocked-other"
  | "success"
  | "failure"
  | "user-interrupted"
  | "none"
  | "running"
  | "no-record";
export type AfterKey = "fixed" | "detour" | "still-blocked" | "unknown";
export type Scene = {
  call: string | null;
  at: string;
  repo: string;
  branch: string | null;
  session: string | null;
  /** `ProjectRow`의 `key`다. */
  project: string | null;
  work: Pick<PeriodWork, "key" | "name" | "track"> | null;
  tool: string | null;
  /** `DayAction`과 같은 값이다. 셸 명령은 `null`이다. */
  targetName: string | null;
  /** 안내 글로 훅을 갈랐다. */
  guessed: boolean;
  /** 거절 줄이 없는 막힘이면 빈 글자다. */
  ruleValue: string;
  /** 훅 이름만 알고 상세를 모르거나, 거절 줄이 없는 막힘이면 빈 글자다. */
  pattern: string;
  /** 한 메시지에서 같이 막힌 호출의 수다. 혼자 막혔으면 1이다. */
  together: number;
  /** 같은 메시지에서 같이 냈고 이 줄에 막히지 않은 호출의 수다. 세션 기록을 읽지 못했으면 `null`이다. */
  alongside: number | null;
  /** 그 세션에서 이 줄이 막은 몇 번째 차단인지다. 1부터 센다. 같이 막힌 장면은 같은 번째이고, 세션 번호가 없으면 `null`이다. */
  nth: number | null;
  next: NextKey;
  /** `next`가 `blocked-again`일 때만 값이 있다. */
  nextPattern: string | null;
  after: AfterKey;
};
export type RuleVerdict = {
  /** 그 판정을 부른 번호다. 기록에 번호가 없으면 `null`이다. */
  call: string | null;
  at: string;
  result: keyof JudgmentCounts;
  project: string | null;
  work: Scene["work"];
  /** `RuleRow`의 `drifted`가 센 이름이라 갈래 브랜치는 합친 앞 이름이다. 기준 브랜치도 이름을 낸다. 브랜치나 프로젝트를 모르면 `null`이다. */
  branch: string | null;
  /** 어긴 자리다. 위반이 아니면 비어 있다. */
  places: string[];
};
/** 위반이 많은 것부터다. 규칙 파일에만 있고 판정이 없는 프로젝트도 든다. */
export type RuleProject = {
  project: string;
  judgments: Judgments;
  /** 글 규칙의 `RuleRow.drifted`처럼 브랜치로 센다. */
  drifted: Ratio;
  file: string | null;
  text: string | null;
};
export type RuleDetailResponse = {
  row: RuleRow;
  scenes: Scene[];
  /** 훅만 값이 있다. */
  byProject: { project: string; blocked: number; drifted: Ratio }[] | null;
  /** 글 규칙만 값이 있다. 새것부터다. */
  verdicts: RuleVerdict[] | null;
  /** 글 규칙만 값이 있다. */
  ruleProjects: RuleProject[] | null;
  /** 글 규칙만 값이 있다. 브랜치를 모르거나 기준 브랜치에서 해 `row.drifted`에 못 넣은 위반과 지킴의 수다. 세지 못했으면 `null`이다. */
  leftOutOfDrift: number | null;
  pairs: { id: string; together: number }[];
  /** 훅만 값이 있다. 더한 값이 `row.blocked`보다 클 수 있다. */
  patterns: { pattern: string; blocked: number }[] | null;
  /** 훅만 값이 있다. `null`은 세지 않았다는 뜻이다. 더한 값은 `row.blocked`와 같다. */
  nextCounts: NextCounts | null;
  fixedAt: "unknown";
  measured: Measured;
};
/** 고른 기간의 위반 가운데 까닭을 찾은 자리만 든다. 프로젝트로 거르지 않는다. */
export type RuleReasonsResponse = {
  reasons: {
    /** `RuleVerdict.call`과 같은 번호다. */
    call: string;
    /** `RuleVerdict.places`의 글자 그대로다. 자리를 적지 않은 위반이면 빈 글자다. */
    place: string;
    reason: string;
  }[];
};

/** `text`는 앞 8,000자이고 `length`는 전체 글자 수다. 글자는 유니코드 코드 포인트로 센다. */
export type Piece = { text: string; length: number; cut: boolean };
export type ActionSource = { tool: string } & (
  | { kind: "command"; command: Piece }
  | { kind: "write"; path: string; content: Piece }
  | { kind: "edit"; path: string; before: Piece; after: Piece }
  | {
      kind: "path";
      path: string;
      /** 시작 줄 · 줄 수 · 쪽이다. 셋 다 없으면 `null`이다. */
      range: {
        offset: number | null;
        limit: number | null;
        pages: string | null;
      } | null;
    }
  /** `input`은 도구에 준 값의 JSON이다. */
  | { kind: "input"; path: string | null; input: Piece }
);
/** 행동을 부르며 적은 글이다. 막힌 장면이면 막힌 행동의 것이다. */
export type ActionWords = {
  /** 도구에 준 설명이다. 「왜」가 아니라 「무엇을 하나」다. 제목으로 모두 보여 자르지 않는다. 없거나 빈 글이면 `null`이다. */
  description: string | null;
  /** 같은 응답에서 이 행동 바로 앞에 한 말이다. 없으면 `null`이다. */
  speech: {
    text: Piece;
    /** 이 말과 다음 말 사이에 같은 응답에서 부른 행동의 수다. 이 행동도 센다. */
    calls: number;
  } | null;
};
export type NoNextKey = Extract<
  NextKey,
  "none" | "user-interrupted" | "running"
>;
export type SceneSourceResponse = {
  call: string;
  blocked: ActionSource;
  /** 막을 때 에이전트에게 보인 글이다. */
  said: Piece | { none: "no-record" };
  next: ActionSource | { none: NoNextKey };
  /** 이 호출을 막은 거절마다 하나다. 기록의 차례다. */
  results: ({ ruleValue: string } & Pick<Scene, "next" | "nextPattern">)[];
} & ActionWords;

export type FolderKey = "rule-log" | "hook-log" | "session-log" | "data";
export type FolderState =
  "ok" | "unset" | "missing" | "denied" | "inside-repo" | "inside-records";
export type StatusResponse = {
  folders: {
    key: FolderKey;
    setting: string;
    path: string | null;
    state: FolderState;
  }[];
  reading: boolean;
  readAt: string;
  /** 추가한 목록 파일의 자리다. */
  projectListFile: string;
  /** 기록 칸의 정본의 판이다. `known`은 도구가 아는 판이고, `found`는 설치된 하네스의 판이며 읽지 못하면 `null`이다. */
  records: { known: number; found: number | null };
  /** `problem`이 `null`이 아니면 파일에 두지 못해 메모리에 둔 것이다. */
  index: {
    state: "building" | "ready";
    readFiles: number;
    totalFiles: number;
    problem: "inside-repo" | "inside-records" | "denied" | null;
    /** 지금 읽는 프로젝트의 `key`다. */
    projects: string[];
  };
};

/** `projects-unreadable`은 추가한 목록 파일을 읽지 못한 것, `projects-unsaved`는 쓰지 못한 것이다. */
export type ApiErrorKey =
  | "not-found"
  | "bad-request"
  | "forbidden-origin"
  | "unreadable"
  | "projects-unreadable"
  | "projects-unsaved";
export type ApiError = { error: ApiErrorKey };

export type StageKey =
  "design" | "plan" | "implement" | "review" | "retro" | "wrap-up";
export type StageSource = "delegated" | "record" | "carried" | "none";
export type ProjectRow = {
  /** 주소에 쓰는 값이다. */
  key: string;
  name: string;
  short: string;
  /** 0 ~ 5이고, 여섯 색이 모두 쓰인 뒤에 추가했으면 `null`이다. */
  colorIndex: number | null;
  /** `YYYY-MM-DD`이고 서버가 도는 컴퓨터의 시간대다. */
  lastDay: string | null;
};
export type ProjectsResponse = { projects: ProjectRow[]; measured: Measured };
export type ProjectPick = Pick<ProjectRow, "key" | "name" | "short"> & {
  /** 홈은 `~`로 줄였다. */
  folder: string;
  /** 세션 파일을 마지막으로 고친 날이다. 기록이 없으면 `null`이다. */
  lastDay: string | null;
  /** 지금 있는 세션 파일의 수다. 맡긴 에이전트의 파일은 세지 않는다. */
  sessions: number;
  isAdded: boolean;
};
export type FoundProjectsResponse = {
  projects: ProjectPick[];
  /** 어느 프로젝트인지 찾지 못한 세션의 수다. */
  unknownSessions: number;
  measured: Measured;
};
/** 값은 `ProjectRow`의 `key`다. 두 번 보내도 결과가 같다. */
export type ChangeAddedRequest = { add: string[]; remove: string[] };
/** 바꾼 뒤에 추가되어 있는 프로젝트의 `key`다. */
export type ChangeAddedResponse = { added: string[] };
export type SessionPlacesResponse = {
  /** 지워진 폴더의 이름으로 짐작해 놓은 세션이다. `project`는 `ProjectRow`의 `key`다. */
  guessed: { project: string; sessions: number }[];
  /** 어느 프로젝트인지 찾지 못해 목록과 하루에서 뺀 세션이다. */
  unknown: { sessions: number };
  measured: Measured;
};
export type DayWork = {
  /** 주소에 쓰는 값이다. */
  key: string;
  name: string;
  nameFrom: "title" | "track" | "branch" | "session";
  kind: "work" | "session";
  continuesBefore: boolean;
  continuesAfter: boolean;
  drifted: boolean;
  unreadAgentFiles: number;
  /** 마지막 행동 뒤 문턱 시간이 지나지 않았고 머지한 행동이 없다. */
  running: boolean;
};
/** 한 행동으로 만든 것이다. 명령에서 알아낸 값이라 추정이다. */
export type MadeKey = "commit" | "pr" | "merge";
export type HookBlock = { hook: string; again: boolean };
/** `startedAt` · `endedAt`은 시간대가 붙은 ISO 글자다. */
export type DayAction = {
  call: string;
  work: string;
  /** 행동의 주인이다. 본 에이전트면 세션 번호다. */
  agent: string;
  /** 본 에이전트의 행동이면 `null`이다. `by`는 맡긴 행동의 부른 번호이고 찾지 못했으면 `null`이다. 그 행동이 다른 날의 것이면 이 답의 `actions`에 없다. */
  delegated: { by: string | null } | null;
  message: string;
  startedAt: string;
  /** `null`이면 결과가 아직 오지 않았다. */
  endedAt: string | null;
  failed: boolean;
  /** 사용자의 답이나 허락을 기다린 행동이다. 기다린 시간과 돈 시간은 기록에서 갈리지 않는다. */
  waitedForUser: boolean;
  tool: string;
  targetName: string | null;
  stage: StageKey | "unknown" | "outside";
  stageSource: StageSource;
  blocks: HookBlock[];
  /** 막힌 행동에만 있다. 막힌 결과를 받은 뒤 새 메시지의 첫 행동이다. */
  nextCall: string | null;
  made: MadeKey[];
};
/** 다음으로 넘어가도 되는지 검사한 기록 하나다. */
export type Check = {
  source: "gate";
  /** 기록의 글자 그대로다. */
  name: string;
  outcome: "passed" | "blocked" | "skipped" | "error";
  /** 기록의 낱말 그대로다. 비었으면 `null`이다. */
  reason: string | null;
  /** 시작한 때다. 시간대가 붙은 ISO 글자다. */
  at: string;
  /** 부른 행동이다. 때로 찾아 추정이고, 찾지 못했으면 `null`이다. 있으면 `actions`에 있다. */
  call: string | null;
};
export type DayResponse = {
  project: string;
  /** `YYYY-MM-DD`이고 서버가 도는 컴퓨터의 시간대다. */
  day: string;
  hasStageRecord: boolean;
  works: DayWork[];
  /** 부른 때의 차례다. */
  actions: DayAction[];
  /** `at`은 시간대가 붙은 ISO 글자다. */
  instructions: { work: string; at: string }[];
  unreadAgentFiles: number;
  /** 어느 작업인지 모르면 `work`가 `null`이다. */
  violations: {
    work: string | null;
    stage: "plan" | "implement";
    at: string;
    rule: string;
  }[];
  /** 시작한 때의 차례다. */
  checks: Check[];
  measured: Measured;
};

export type PeriodDays = 1 | 7 | 30;
export type BlockRun = {
  hook: string;
  /** 처음 막힌 행동의 도구다. */
  tool: string;
  /** 고른 기간 안의 것이고 때의 차례다. */
  blocks: { call: string; at: string; again: boolean }[];
  /** 마지막 막힘의 다음 행동이다. */
  end: Exclude<NextKey, "blocked-again">;
};
export type PeriodViolation = Omit<DayResponse["violations"][number], "work">;
export type PeriodWork = Omit<DayWork, "kind" | "running"> & {
  /** 이름을 작업 기록에서 찾았을 때의 트랙이다. 이름이 트랙이나 브랜치면 `null`이다. */
  track: string | null;
  /** `ended`는 마지막 행동 뒤 문턱 시간이 지난 것이라 추정이다. */
  state: "running" | "merged" | "ended";
  startedAt: string;
  endedAt: string;
  /**
   * 기간 안에서 행동을 부른 날이고 이른 날부터다. 결과만 온 날은 없다.
   * `YYYY-MM-DD`이고 서버가 도는 컴퓨터의 시간대다.
   */
  calledDays: string[];
  actions: number;
  instructions: number;
  commits: number;
  runs: BlockRun[];
  violations: PeriodViolation[];
};
export type PeriodResponse = {
  project: string;
  days: PeriodDays;
  /** `YYYY-MM-DD`이고 이 날도 든다. */
  lastDay: string;
  /**
   * 기록이 시작된 때다. 이 앞의 수는 0이 아니라 「기록 없음」이다.
   * `blocks`는 거절 기록의 첫 줄과 훅 기록의 첫 막음 가운데 이른 것이고, `violations`는 판정 기록의 첫 줄이다.
   * `blocks`는 모든 프로젝트의 기록에서, `violations`는 이 프로젝트의 판정에서 찾는다.
   */
  recordedFrom: { blocks: string | null; violations: string | null };
  /** 기간 안의 첫 행동의 차례다. 기준 브랜치의 세션은 없다. */
  works: PeriodWork[];
  /** 기준 브랜치에서 일한 세션을 모은 것이다. */
  base: Pick<PeriodWork, "actions" | "runs" | "violations"> & {
    sessions: number;
  };
  /** 작업을 모르는 위반이다. */
  unknownViolations: PeriodViolation[];
  measured: Measured;
};

/** 색인을 만드는 동안의 수는 `counting`, 기록이 시작되기 전의 날은 `no-record`다. */
export type ActivityResponse = {
  project: string;
  /** 행동을 셀 수 있는 가장 이른 날이다. */
  firstDay: string | null;
  /** 이른 날부터 30개다. */
  days: { day: string; actions: Count; blocks: Count }[];
  measured: Measured;
};
/** 세션 기록으로 세는 수가 없는 까닭이다. */
export type NoActionKey = "no-record" | "counting" | "unreadable";
/** 규칙 기록으로 세는 수가 없는 까닭이다. `no-harness`는 프로젝트 하나에만 쓴다. */
export type NoVerdictKey = "no-record" | "unreadable" | "no-harness";
/** `work`의 이름은 `PeriodWork`의 이름과 같다. 기준 브랜치와 브랜치가 없는 행동에는 이름이 없다. */
export type DashboardWork =
  { kind: "work"; name: string } | { kind: "base" } | { kind: "no-branch" };
export type DashboardProject = Pick<
  ProjectRow,
  "key" | "name" | "colorIndex"
> & {
  /** 고른 기간과 상관없는 마지막 행동의 때다. */
  lastActionAt: { value: string } | { none: NoActionKey };
  /** 고른 기간의 것이다. */
  actions:
    | {
        /** `DashboardResponse`의 `slotStarts`와 차례와 수가 같다. */
        slots: number[];
        activeDays: number;
        /** 같은 기간의 `PeriodResponse`에 있는 작업의 수와 같다. */
        works: number;
        /** 기준 브랜치나 브랜치 없이 일한 세션의 수다. `works`에 들지 않는다. */
        sessions: number;
        lastWork: DashboardWork;
        /** 고른 기간에 마지막으로 행동한 날이다. */
        lastDay: string;
      }
    | { none: Exclude<NoActionKey, "unreadable"> }
    /** `files`는 못 읽은 세션 기록의 수다. */
    | { none: "unreadable"; files: number };
  verdicts:
    | {
        kept: number;
        violated: number;
        /** 위반이 없으면 `null`이다. */
        mostViolated: { rule: string; violated: number } | null;
      }
    | { none: NoVerdictKey };
};
export type DashboardResponse = {
  days: PeriodDays;
  firstDay: string;
  lastDay: string;
  /** 추가한 프로젝트 모두에서 가장 이른 행동의 때다. 행동이 없거나 집계 중이면 `null`이다. */
  firstActionAt: string | null;
  /** 모든 판정 가운데 가장 이른 것의 때다. 판정이 없으면 `null`이다. */
  firstVerdictAt: string | null;
  /** 칸이 시작하는 때다. 하루는 24칸, 7일은 168칸, 30일은 30칸이다. */
  slotStarts: string[];
  /** 활동의 막대 하나에 든 칸의 수다. 7일은 24, 나머지는 1이다. */
  slotsPerBar: 1 | 24;
  projects: DashboardProject[];
  totals: {
    /** `unread`는 세션 기록을 못 읽어 뺀 프로젝트의 수다. */
    worked:
      { value: number; added: number; unread: number } | { none: "counting" };
    /** 활동의 막대마다의 합계다. 못 읽은 프로젝트는 뺀다. */
    bars: number[] | { none: "counting" };
    /** `listed`는 지금 있는 규칙의 수다. */
    judged:
      { value: number; listed: number } | { none: "no-record" | "unreadable" };
    verdicts:
      | { kept: number; violated: number; projects: number }
      | { none: "no-record" | "unreadable" };
  };
  measured: Measured;
};
export type WorkStagesResponse = {
  project: string;
  work: string;
  /** 그 작업의 행동이 있는 날마다 하나이고 이른 것부터다. */
  days: { day: string; startedAt: string; endedAt: string }[];
  /** 단계를 적은 줄마다 하나이고 때의 차례다. */
  starts: { stage: StageKey; at: string; todo: string; why: string }[];
  measured: Measured;
};
export type ActionSourceResponse = {
  call: string;
  action: ActionSource;
} & ActionWords;
export type ChangeEvent = {
  projects: string[];
  /** 추가한 목록이 바뀌었다. */
  listChanged: boolean;
};
