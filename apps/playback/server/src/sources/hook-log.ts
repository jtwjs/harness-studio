/**
 * 결과 낱말의 표는 하네스 플러그인 1.14.0의 훅 코드와 견줬다.
 * 하네스의 계약 정본이 나오면 이 표를 거기서 읽는다.
 */
import {
  createLogReader,
  firstAndLastOf,
  type LogLine,
  trackOf,
} from "./log-lines.ts";

export type HookOutcome =
  "passed" | "blocked" | "asked" | "noticed" | "skipped" | "unseen";

export type HookLine = {
  at: string;
  atMs: number;
  repo: string;
  hook: string;
  outcome: HookOutcome;
  word: string;
  session: string | null;
  test: boolean;
  call: string | null;
  branch: string | null;
  /** 기록의 글자 그대로다. */
  stage: string | null;
  stageBy: string | null;
  mainRepo: string | null;
  track: string | null;
};

export type GateLine = {
  name: string;
  outcome: HookOutcome;
  /** 기록의 낱말 그대로다. */
  reason: string | null;
  startedMs: number;
  /** 기록의 세션 칸이 비었으면 `null`이다. */
  session: string | null;
};

type Outside = "project" | "gate" | "other";

export type HookLog = {
  /** 출처가 빈 줄이다. */
  lines: HookLine[];
  /** 출처가 적혀 `lines`에서 뺀 줄의 수다. 시험 줄은 세지 않는다. */
  outsideLines: Record<Outside, number>;
  /** 파일의 차례다. 시험 줄은 뺀다. */
  gateLines: GateLine[];
  brokenLines: number;
  /** 아는 칸보다 칸이 더 있는 줄의 수다. 그 줄을 빼지는 않는다. */
  widerLines: number;
  unreadableFiles: number;
  /** 깨진 줄을 뺀 모든 줄 가운데 가장 이른 시각이다. */
  first: string | null;
  /** 깨진 줄을 뺀 모든 줄 가운데 가장 늦은 시각이다. */
  last: string | null;
};

type ReadLine = {
  kind: "read";
  line: HookLine;
  /** 게이트의 줄이 아니거나 시험 줄이면 `null`이다. */
  gateLine: GateLine | null;
  outside: Outside | null;
  wider: boolean;
};
type ParsedLine = { kind: "broken" } | ReadLine;

const WORDS: Record<HookOutcome, string[]> = {
  passed: ["pass", "clean", "formatted", "paired", "scoring"],
  blocked: ["blocked"],
  asked: ["ask"],
  noticed: ["warn", "notice", "shown", "injected", "drift"],
  skipped: [
    "skip",
    "excluded",
    "ignore",
    "off",
    "nocfg",
    "nofile",
    "nogit",
    "noinput",
    "nolist",
    "norepo",
    "noseat",
    "notool",
    "notworktree",
    "noword",
    "nonhuman",
  ],
  unseen: ["error", "unknown", "badinput", "nofmt", "nopython", "noyaml"],
};

const SAW_TARGET: Record<HookOutcome, boolean> = {
  passed: true,
  blocked: true,
  asked: true,
  noticed: true,
  skipped: false,
  unseen: false,
};

export const HOOK_LOG_EXTENSION = ".tsv";
const KNOWN_CELLS = 14;
const TEST_SESSION = "test";

const OUTCOMES = Object.keys(WORDS) as HookOutcome[];

const outcomeOf = (word: string, detail: string): HookOutcome => {
  const diedWhileRunning = word === "skip" && detail === "error";
  if (diedWhileRunning) return "unseen";

  return OUTCOMES.find((outcome) => WORDS[outcome].includes(word)) ?? "unseen";
};

export const sawTarget = (outcome: HookOutcome) => SAW_TARGET[outcome];

const NAMED_ORIGINS = ["project", "gate"] as const;

/** 받은 글을 그대로 돌려주면 그 글이 나누기 전의 기록을 메모리에 붙든다. */
const outsideOf = (origin: string): Outside | null => {
  if (origin === "") return null;

  return NAMED_ORIGINS.find((name) => name === origin) ?? "other";
};

/** 줄마다 거의 다른 글은 `once`, 줄 사이에 되풀이되는 글은 `repeated`로 남긴다. */
type KeepText = {
  once: (text: string) => string;
  repeated: (text: string) => string;
};

const keepAsIs = (text: string) => text;
const KEEP_AS_IS: KeepText = { once: keepAsIs, repeated: keepAsIs };

/** 나눈 글은 나누기 전의 기록을 통째로 메모리에 붙든다. 바이트로 옮겨 새 글로 만들면 끊긴다. */
const detachedText = (text: string) => Buffer.from(text).toString();

/** 오래 들고 있을 줄에 쓴다. 되풀이되는 글은 하나를 나눠 쓴다. */
const createSharedText = (): KeepText => {
  const sharedTexts = new Map<string, string>();

  return {
    once: detachedText,
    repeated: (text) => {
      const known = sharedTexts.get(text);
      if (known !== undefined) return known;

      const shared = detachedText(text);
      sharedTexts.set(shared, shared);

      return shared;
    },
  };
};

const filledOf = (
  cell: string | undefined,
  keep: (text: string) => string,
): string | null => (cell === undefined || cell === "" ? null : keep(cell));

const tookMsOf = (cell: string | undefined) => {
  const ms = Number(cell);

  return Number.isFinite(ms) ? ms : 0;
};

const contextOf = (cells: string[], { once, repeated }: KeepText) => {
  const [call, , branch, stage, stageBy, mainRepo, track] = cells.slice(7);

  return {
    call: filledOf(call, once),
    branch: filledOf(branch, repeated),
    stage: filledOf(stage, repeated),
    stageBy: filledOf(stageBy, repeated),
    mainRepo: filledOf(mainRepo, repeated),
    track: trackOf(filledOf(track, repeated)),
  };
};

const gateLineOf = (
  line: HookLine,
  reason: string | null,
  took: string | undefined,
): GateLine => ({
  name: line.hook,
  outcome: line.outcome,
  reason,
  startedMs: line.atMs - tookMsOf(took),
  session: line.session,
});

const parseLine = (
  { text, unterminated }: LogLine,
  keep: KeepText,
): ParsedLine[] => {
  const cells = text.split("\t");
  const [at, repo, hook, word, took, detail, session, , origin = ""] = cells;
  if (
    at === undefined ||
    repo === undefined ||
    hook === undefined ||
    word === undefined ||
    detail === undefined
  ) {
    return unterminated ? [] : [{ kind: "broken" }];
  }

  const atMs = new Date(at).getTime();
  if (Number.isNaN(atMs)) return [{ kind: "broken" }];

  const test = session === TEST_SESSION;
  const outside = outsideOf(origin);
  const line = {
    at: keep.once(at),
    atMs,
    repo: keep.repeated(repo),
    hook: keep.repeated(hook),
    outcome: outcomeOf(word, detail),
    word: keep.repeated(word),
    session: test ? null : filledOf(session, keep.once),
    test,
    ...contextOf(cells, keep),
  };

  return [
    {
      kind: "read",
      line,
      gateLine:
        outside === "gate" && !test
          ? gateLineOf(line, filledOf(detail, keep.once), took)
          : null,
      outside,
      wider: cells.length > KNOWN_CELLS,
    },
  ];
};

/** 그 줄의 세션이다. 모르면 `null`이고, 시험 줄은 비어 있다. */
export const hookSessionsIn = (logLine: LogLine): (string | null)[] =>
  parseLine(logLine, KEEP_AS_IS).flatMap((entry) => {
    if (entry.kind === "broken") return [null];

    return entry.line.test ? [] : [entry.line.session];
  });

const hookLogOf = (parsed: ParsedLine[], unreadableFiles: number): HookLog => {
  const read = parsed.filter((entry) => entry.kind === "read");
  const { first, last } = firstAndLastOf(read.map(({ line }) => line));
  const countOutside = (origin: Outside) =>
    read.filter(({ line, outside }) => outside === origin && !line.test).length;

  return {
    lines: read
      .filter(({ outside }) => outside === null)
      .map(({ line }) => line),
    outsideLines: {
      project: countOutside("project"),
      gate: countOutside("gate"),
      other: countOutside("other"),
    },
    gateLines: read.flatMap(({ gateLine }) => gateLine ?? []),
    brokenLines: parsed.length - read.length,
    widerLines: read.filter(({ wider }) => wider).length,
    unreadableFiles,
    first: first?.at ?? null,
    last: last?.at ?? null,
  };
};

/** 돌려준 함수는 부를 때마다 지금 기록을 낸다. */
export const createHookLogReader = (
  dir: string | null,
): (() => Promise<HookLog>) => {
  const keep = createSharedText();
  const read = createLogReader(dir, HOOK_LOG_EXTENSION, (line) =>
    parseLine(line, keep),
  );

  return async () => {
    const { parsed, unreadable } = await read();

    return hookLogOf(parsed, unreadable.files.length);
  };
};
