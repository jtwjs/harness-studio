/** 세션 기록 한 파일의 줄과 막음 · 판정의 줄을 만드는 도우미다. 모든 값은 지어낸 것이다. */
import type { Deny, Judgment } from "../src/sources/rule-log.ts";
import type { SessionEvent } from "../src/sources/session-log.ts";

type CallEvent = Extract<SessionEvent, { kind: "call" }>;
type ResultEvent = Extract<SessionEvent, { kind: "result" }>;

export const MINUTE_MS = 60_000;
export const SAMPLE_HOOK = "sample-guard";
const SESSION = "sess-1";
const PLACE = { branch: "feature/a", folder: "/work/sample-repo" };

/** 2026년 12월의 날과 그날 0시부터 센 분이다. 날이 0이면 11월 30일이다. */
export const december = (day: number, minute: number) =>
  new Date(2026, 11, day).getTime() + minute * MINUTE_MS;

export const isoOf = (ms: number) => new Date(ms).toISOString();

/** 저마다 다른 메시지에서 부른다. */
export const callEvent = (
  id: string,
  atMs: number,
  over: Partial<Omit<CallEvent, "call" | "atMs">> = {},
): CallEvent => ({
  ...PLACE,
  kind: "call",
  call: id,
  message: `msg-${id}`,
  tool: "Edit",
  atMs,
  targetName: null,
  tried: [],
  ...over,
});

export const resultEvent = (
  id: string,
  atMs: number,
  over: Partial<Omit<ResultEvent, "call" | "atMs">> = {},
): SessionEvent => ({
  kind: "result",
  call: id,
  failed: false,
  userDecided: false,
  blockedBy: null,
  recorded: [],
  madePr: null,
  background: false,
  atMs,
  ...over,
});

export const typedEvent = (atMs: number): SessionEvent => ({
  ...PLACE,
  kind: "user",
  atMs,
});

export const backgroundEndEvent = (
  call: string,
  atMs: number,
): SessionEvent => ({ kind: "background-end", call, atMs });

/** 부르고 1분 뒤에 성공한다. */
export const passed = (
  id: string,
  atMs: number,
  over: Partial<Omit<CallEvent, "call" | "atMs">> = {},
): SessionEvent[] => [
  callEvent(id, atMs, over),
  resultEvent(id, atMs + MINUTE_MS),
];

/** 부르고 1분 뒤에 실패한다. 막은 줄은 `denyOf`로 따로 만든다. */
export const refused = (
  id: string,
  atMs: number,
  over: Partial<Omit<CallEvent, "call" | "atMs">> = {},
): SessionEvent[] => [
  callEvent(id, atMs, over),
  resultEvent(id, atMs + MINUTE_MS, { failed: true }),
];

export const denyOf = (id: string, atMs: number, hook = SAMPLE_HOOK): Deny => ({
  t: isoOf(atMs),
  atMs,
  repo: "sample-repo",
  session: SESSION,
  rule: `${hook}/pattern-a`,
  tool: "Edit",
  call: id,
  branch: PLACE.branch,
  dir: "sample-repo",
  hook,
  origin: null,
  harness: "0.0.0",
});

/** 구현 뒤의 판정에서 규칙 하나를 어긴 줄이다. */
export const violationOf = (
  rule: string,
  atMs: number,
  over: Partial<Omit<Judgment, "t" | "atMs" | "rule">> = {},
): Judgment => ({
  t: isoOf(atMs),
  atMs,
  repo: "sample-repo",
  session: SESSION,
  stage: "구현",
  rule,
  result: "어김",
  call: `judge-${atMs}`,
  nth: 1,
  branch: PLACE.branch,
  where: null,
  ...over,
});

export const mainFile = (events: SessionEvent[], session = SESSION) => ({
  session,
  agent: session,
  delegated: null,
  events,
});
