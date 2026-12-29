/**
 * 결과 낱말의 표는 하네스 플러그인 1.14.0의 훅 코드와 견줬다.
 * 하네스의 계약 정본이 나오면 이 표를 거기서 읽는다.
 */
import { type LogLine, readLogLines } from "./log-lines.ts";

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
};

export type HookLog = {
  lines: HookLine[];
  brokenLines: number;
  /** 아는 칸보다 칸이 더 있는 줄의 수다. 그 줄은 `lines`에도 든다. */
  widerLines: number;
  unreadableFiles: number;
  /** 깨진 줄을 뺀 모든 줄 가운데 가장 이른 시각이다. */
  first: string | null;
  /** 깨진 줄을 뺀 모든 줄 가운데 가장 늦은 시각이다. */
  last: string | null;
};

type ParsedLine =
  { kind: "broken" } | { kind: "read"; line: HookLine; wider: boolean };

const WORDS: Record<HookOutcome, string[]> = {
  passed: ["pass", "clean", "formatted", "paired"],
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

const KNOWN_CELLS = 7;
const TEST_SESSION = "test";

const OUTCOMES = Object.keys(WORDS) as HookOutcome[];

const outcomeOf = (word: string, detail: string): HookOutcome => {
  const diedWhileRunning = word === "skip" && detail === "error";
  if (diedWhileRunning) return "unseen";

  return OUTCOMES.find((outcome) => WORDS[outcome].includes(word)) ?? "unseen";
};

export const sawTarget = (outcome: HookOutcome) => SAW_TARGET[outcome];

const parseLine = ({ text, unterminated }: LogLine): ParsedLine[] => {
  const cells = text.split("\t");
  const [at, repo, hook, word, , detail, session = ""] = cells;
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
        session: test || session === "" ? null : session,
        test,
      },
      wider: cells.length > KNOWN_CELLS,
    },
  ];
};

export const readHookLog = async (dir: string | null): Promise<HookLog> => {
  const { lines: logLines, unreadableFiles } = await readLogLines(dir, ".tsv");
  const parsed = logLines.flatMap(parseLine);
  const read = parsed.filter((entry) => entry.kind === "read");
  const lines = read.map(({ line }) => line);
  const byTime = lines.toSorted((a, b) => a.atMs - b.atMs);

  return {
    lines,
    brokenLines: parsed.length - read.length,
    widerLines: read.filter(({ wider }) => wider).length,
    unreadableFiles,
    first: byTime[0]?.at ?? null,
    last: byTime.at(-1)?.at ?? null,
  };
};
