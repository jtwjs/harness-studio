import {
  createLogReader,
  type Fields,
  fieldsOf,
  firstAndLastOf,
  isFields,
  type LogLine,
  numberOf,
  parseJson,
  textOf,
  type UnreadableLog,
} from "./log-lines.ts";

type Stamp = { t: string; atMs: number };

export type Deny = Stamp & {
  repo: string;
  session: string | null;
  rule: string;
  tool: string | null;
  call: string | null;
  branch: string | null;
  dir: string | null;
  hook: string | null;
  origin: string | null;
  harness: string | null;
};

export const RULE_LOG_EXTENSION = ".jsonl";
/** 판정한 때를 모르면 하네스가 `at`을 `null`로 적는다. */
const UNTIMED_JUDGMENT = "때를 모르는 판정";
const JUDGMENT_RESULTS = ["어김", "지킴", "해당없음", "모름"] as const;

export type Judgment = Stamp & {
  repo: string;
  session: string | null;
  stage: "계획" | "구현";
  rule: string;
  result: (typeof JUDGMENT_RESULTS)[number];
  call: string | null;
  nth: number | null;
  branch: string | null;
  /** 판정이 적은 어긴 자리다. 판정이 적지 않았으면 `null`이다. */
  where: string | null;
};

export type Load = Stamp & {
  repo: string;
  session: string | null;
  again: boolean;
  file: string | null;
};

export type RuleLog = {
  denies: Deny[];
  judgments: Judgment[];
  loads: Load[];
  brokenLines: number;
  unreadKinds: { kind: string; lines: number }[];
  unreadableFiles: number;
  unreadable: UnreadableLog;
  /** 깨진 줄을 뺀 모든 줄 가운데 가장 이른 시각이다. */
  first: string | null;
  /** 깨진 줄을 뺀 모든 줄 가운데 가장 늦은 시각이다. */
  last: string | null;
};

type ParsedLine =
  | { kind: "broken" }
  | { kind: "deny"; stamp: Stamp; deny: Deny }
  | { kind: "judgment"; stamp: Stamp; judgment: Judgment }
  | { kind: "load"; stamp: Stamp; load: Load }
  | { kind: "unused"; stamp: Stamp }
  | { kind: "unread"; stamp: Stamp; name: string };

const BROKEN: ParsedLine = { kind: "broken" };

const parseDeny = (stamp: Stamp, fields: Fields): ParsedLine => {
  const repo = textOf(fields.repo);
  const rule = textOf(fields.rule);
  if (repo === null || rule === null) return BROKEN;

  return {
    kind: "deny",
    stamp,
    deny: {
      ...stamp,
      repo,
      session: textOf(fields.session),
      rule,
      tool: textOf(fields.tool),
      call: textOf(fields.call),
      branch: textOf(fields.branch),
      dir: textOf(fields.dir),
      hook: textOf(fields.hook),
      origin: textOf(fields.origin),
      harness: textOf(fields.harness),
    },
  };
};

/** 훅이 남긴 줄이거나, 볼 규칙이 없어 판정을 부르지 않았다고 스크립트가 적은 줄이다. */
const isNotJudged = ({ source, result }: Fields) =>
  source === "hook" || (source === "script" && result === "규칙 없음");

const parseJudgment = (
  stamp: Stamp,
  fields: Fields,
  stage: Judgment["stage"],
): ParsedLine => {
  if (isNotJudged(fields)) return { kind: "unused", stamp };

  const repo = textOf(fields.repo);
  const rule = textOf(fields.rule);
  const result = JUDGMENT_RESULTS.find((known) => known === fields.result);
  if (repo === null || rule === null || result === undefined) return BROKEN;

  return {
    kind: "judgment",
    stamp,
    judgment: {
      ...stamp,
      repo,
      session: textOf(fields.session),
      stage,
      rule,
      result,
      call: textOf(fields.call),
      nth: numberOf(fields.nth),
      branch: textOf(fields.branch),
      where: textOf(fields.where),
    },
  };
};

const parseLoad = (
  stamp: Stamp,
  fields: Fields,
  again: boolean,
): ParsedLine => {
  const repo = textOf(fields.repo);
  if (repo === null) return BROKEN;

  return {
    kind: "load",
    stamp,
    load: {
      ...stamp,
      repo,
      session: textOf(fields.session),
      again,
      file: textOf(fields.file),
    },
  };
};

const parseFields = (fields: unknown): ParsedLine => {
  if (!isFields(fields)) return BROKEN;

  const { at, t } = fields;
  if (typeof t !== "string") return BROKEN;

  const stamp = { t, atMs: Date.parse(t) };
  if (Number.isNaN(stamp.atMs)) return BROKEN;
  if (at === null) return { kind: "unread", stamp, name: UNTIMED_JUDGMENT };
  if (typeof at !== "string") return BROKEN;

  switch (at) {
    case "거절":
      return parseDeny(stamp, fields);
    case "계획":
    case "구현":
      return parseJudgment(stamp, fields, at);
    case "실림":
      return parseLoad(stamp, fields, false);
    case "다시 실음":
      return parseLoad(stamp, fields, true);
    case "신호":
      return { kind: "unused", stamp };
    default:
      return { kind: "unread", stamp, name: at };
  }
};

const parseLine = ({ text, unterminated }: LogLine): ParsedLine[] => {
  const json = parseJson(text);
  if (json) return [parseFields(json.value)];

  return unterminated ? [] : [BROKEN];
};

const countKinds = (lines: ParsedLine[]) => {
  const names = lines.flatMap((line) =>
    line.kind === "unread" ? line.name : [],
  );

  return [...Map.groupBy(names, (name) => name)]
    .map(([kind, same]) => ({ kind, lines: same.length }))
    .sort((a, b) => (a.kind < b.kind ? -1 : 1));
};

/** 그 줄의 세션이다. 모르면 `null`이다. */
export const ruleSessionsIn = ({ text }: LogLine): (string | null)[] => [
  textOf(fieldsOf(parseJson(text)?.value).session),
];

const ruleLogOf = (lines: ParsedLine[], unreadable: UnreadableLog): RuleLog => {
  const { first, last } = firstAndLastOf(
    lines.flatMap((line) => (line.kind === "broken" ? [] : line.stamp)),
  );

  return {
    denies: lines.flatMap((line) => (line.kind === "deny" ? line.deny : [])),
    judgments: lines.flatMap((line) =>
      line.kind === "judgment" ? line.judgment : [],
    ),
    loads: lines.flatMap((line) => (line.kind === "load" ? line.load : [])),
    brokenLines: lines.filter((line) => line.kind === "broken").length,
    unreadKinds: countKinds(lines),
    unreadableFiles: unreadable.files.length,
    unreadable,
    first: first?.t ?? null,
    last: last?.t ?? null,
  };
};

/** 돌려준 함수는 부를 때마다 지금 기록을 낸다. */
export const createRuleLogReader = (
  dir: string | null,
): (() => Promise<RuleLog>) => {
  const read = createLogReader(dir, RULE_LOG_EXTENSION, parseLine);

  return async () => {
    const { parsed, unreadable } = await read();

    return ruleLogOf(parsed, unreadable);
  };
};
