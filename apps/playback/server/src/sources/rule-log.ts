import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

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
  /** 깨진 줄을 뺀 모든 줄 가운데 가장 이른 시각이다. */
  first: string | null;
  /** 깨진 줄을 뺀 모든 줄 가운데 가장 늦은 시각이다. */
  last: string | null;
};

type Fields = Record<string, unknown>;
type ParsedLine =
  | { kind: "broken" }
  | { kind: "deny"; stamp: Stamp; deny: Deny }
  | { kind: "judgment"; stamp: Stamp; judgment: Judgment }
  | { kind: "load"; stamp: Stamp; load: Load }
  | { kind: "unused"; stamp: Stamp }
  | { kind: "unread"; stamp: Stamp; name: string };

const BROKEN: ParsedLine = { kind: "broken" };

const textOf = (value: unknown) => (typeof value === "string" ? value : null);
const numberOf = (value: unknown) => (typeof value === "number" ? value : null);

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseJson = (line: string): { value: unknown } | null => {
  try {
    return { value: JSON.parse(line) };
  } catch {
    return null;
  }
};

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

const parseJudgment = (
  stamp: Stamp,
  fields: Fields,
  stage: Judgment["stage"],
): ParsedLine => {
  if (fields.source === "hook") return { kind: "unused", stamp };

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
  if (typeof at !== "string" || typeof t !== "string") return BROKEN;

  const stamp = { t, atMs: Date.parse(t) };
  if (Number.isNaN(stamp.atMs)) return BROKEN;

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

const parseText = (text: string): ParsedLine[] => {
  const lines = text.split("\n");

  return lines.flatMap((line, index) => {
    if (line.trim() === "") return [];

    const json = parseJson(line);
    if (json) return parseFields(json.value);

    const isBeingWritten = index === lines.length - 1;

    return isBeingWritten ? [] : BROKEN;
  });
};

const readTexts = async (dir: string): Promise<string[]> => {
  const names = await readdir(dir).catch(() => []);
  const files = names.filter((name) => name.endsWith(".jsonl")).sort();

  return Promise.all(
    files.map((name) => readFile(join(dir, name), "utf8").catch(() => "")),
  );
};

const countKinds = (lines: ParsedLine[]) => {
  const names = lines.flatMap((line) =>
    line.kind === "unread" ? line.name : [],
  );

  return [...Map.groupBy(names, (name) => name)]
    .map(([kind, same]) => ({ kind, lines: same.length }))
    .sort((a, b) => (a.kind < b.kind ? -1 : 1));
};

export const readRuleLog = async (dir: string): Promise<RuleLog> => {
  const lines = (await readTexts(dir)).flatMap(parseText);
  const stamps = lines
    .flatMap((line) => (line.kind === "broken" ? [] : line.stamp))
    .sort((a, b) => a.atMs - b.atMs);

  return {
    denies: lines.flatMap((line) => (line.kind === "deny" ? line.deny : [])),
    judgments: lines.flatMap((line) =>
      line.kind === "judgment" ? line.judgment : [],
    ),
    loads: lines.flatMap((line) => (line.kind === "load" ? line.load : [])),
    brokenLines: lines.filter((line) => line.kind === "broken").length,
    unreadKinds: countKinds(lines),
    first: stamps[0]?.t ?? null,
    last: stamps.at(-1)?.t ?? null,
  };
};
