import { readFile } from "node:fs/promises";
import {
  type Fields,
  isFields,
  type LogLine,
  parseJson,
  splitLines,
  textOf,
  trackOf,
} from "./log-lines.ts";

type TrackTitle = {
  repo: string;
  track: string;
  title: string;
  atMs: number;
};

type StageNote = {
  repo: string;
  track: string | null;
  branch: string | null;
  stage: string;
  todo: string;
  why: string;
  atMs: number;
};

export type WorkLog = {
  /** 줄의 차례다. 같은 레포와 트랙이 여럿이면 뒤의 것이 맞다. */
  titles: TrackTitle[];
  /** 줄의 차례다. */
  stages: StageNote[];
  brokenLines: number;
};

type ParsedLine =
  | { kind: "broken" }
  | { kind: "unread" }
  | { kind: "title"; title: TrackTitle }
  | { kind: "stage"; stage: StageNote };

const BROKEN: ParsedLine = { kind: "broken" };

const timeOf = (fields: Fields) => {
  const atMs = Date.parse(textOf(fields.t) ?? "");

  return Number.isNaN(atMs) ? null : atMs;
};

const parseTitle = (fields: Fields): ParsedLine => {
  const atMs = timeOf(fields);
  const repo = textOf(fields.repo);
  const track = textOf(fields.track);
  const title = textOf(fields.title);
  if (atMs === null || repo === null || track === null || title === null) {
    return BROKEN;
  }

  return { kind: "title", title: { repo, track, title, atMs } };
};

const parseStage = (fields: Fields): ParsedLine => {
  const atMs = timeOf(fields);
  const repo = textOf(fields.repo);
  const stage = textOf(fields.stage);
  const todo = textOf(fields.do);
  const why = textOf(fields.why);
  if (
    atMs === null ||
    repo === null ||
    stage === null ||
    todo === null ||
    why === null
  ) {
    return BROKEN;
  }

  return {
    kind: "stage",
    stage: {
      repo,
      track: trackOf(fields.track),
      branch: textOf(fields.branch),
      stage,
      todo,
      why,
      atMs,
    },
  };
};

const parseFields = (fields: unknown): ParsedLine => {
  if (!isFields(fields) || typeof fields.kind !== "string") return BROKEN;

  switch (fields.kind) {
    case "트랙":
      return parseTitle(fields);
    case "단계":
      return parseStage(fields);
    default:
      return { kind: "unread" };
  }
};

const parseLine = ({ text, unterminated }: LogLine): ParsedLine[] => {
  const json = parseJson(text);
  if (json) return [parseFields(json.value)];

  return unterminated ? [] : [BROKEN];
};

/** 파일이 없거나 읽지 못하면 빈 값이다. */
export const readWorkLog = async (file: string | null): Promise<WorkLog> => {
  const text =
    file === null ? "" : await readFile(file, "utf8").catch(() => "");
  const lines = splitLines(text).flatMap(parseLine);

  return {
    titles: lines.flatMap((line) => (line.kind === "title" ? line.title : [])),
    stages: lines.flatMap((line) => (line.kind === "stage" ? line.stage : [])),
    brokenLines: lines.filter(({ kind }) => kind === "broken").length,
  };
};
