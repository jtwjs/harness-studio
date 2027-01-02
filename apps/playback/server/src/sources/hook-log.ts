/**
 * 결과 낱말의 표는 하네스 플러그인 1.14.0의 훅 코드와 견줬다.
 * 하네스의 계약 정본이 나오면 이 표를 거기서 읽는다.
 */
import { type LogLine, readLogLines, trackOf } from "./log-lines.ts";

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
  reason: string | null;
  tookMs: number;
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

const outsideOf = (origin: string): Outside | null => {
  if (origin === "") return null;

  return origin === "project" || origin === "gate" ? origin : "other";
};

const filledOf = (cell: string | undefined) =>
  cell === undefined || cell === "" ? null : cell;

const tookMsOf = (cell: string | undefined) => {
  const ms = Number(cell);

  return Number.isFinite(ms) ? ms : 0;
};

const contextOf = (cells: string[]) => {
  const [call, , branch, stage, stageBy, mainRepo, track] = cells.slice(7);

  return {
    call: filledOf(call),
    branch: filledOf(branch),
    stage: filledOf(stage),
    stageBy: filledOf(stageBy),
    mainRepo: filledOf(mainRepo),
    track: trackOf(filledOf(track)),
  };
};

const parseLine = ({ text, unterminated }: LogLine): ParsedLine[] => {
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

  return [
    {
      kind: "read",
      line: {
        at,
        atMs,
        repo,
        hook,
        outcome: outcomeOf(word, detail),
        word,
        session: test ? null : filledOf(session),
        test,
        ...contextOf(cells),
      },
      reason: filledOf(detail),
      tookMs: tookMsOf(took),
      outside: outsideOf(origin),
      wider: cells.length > KNOWN_CELLS,
    },
  ];
};

const gateLineOf = ({ line, reason, tookMs }: ReadLine): GateLine => ({
  name: line.hook,
  outcome: line.outcome,
  reason,
  startedMs: line.atMs - tookMs,
  session: line.session,
});

/** 그 줄의 세션이다. 모르면 `null`이고, 시험 줄은 비어 있다. */
export const hookSessionsIn = (logLine: LogLine): (string | null)[] =>
  parseLine(logLine).flatMap((entry) => {
    if (entry.kind === "broken") return [null];

    return entry.line.test ? [] : [entry.line.session];
  });

export const readHookLog = async (dir: string | null): Promise<HookLog> => {
  const { lines: logLines, unreadableFiles } = await readLogLines(
    dir,
    HOOK_LOG_EXTENSION,
  );
  const parsed = logLines.flatMap(parseLine);
  const read = parsed.filter((entry) => entry.kind === "read");
  const byTime = read
    .map(({ line }) => line)
    .toSorted((a, b) => a.atMs - b.atMs);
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
    gateLines: read
      .filter(({ line, outside }) => outside === "gate" && !line.test)
      .map(gateLineOf),
    brokenLines: parsed.length - read.length,
    widerLines: read.filter(({ wider }) => wider).length,
    unreadableFiles,
    first: byTime[0]?.at ?? null,
    last: byTime.at(-1)?.at ?? null,
  };
};
