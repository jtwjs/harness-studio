import { createReadStream } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { splitLines } from "./log-lines.ts";

export type SessionEvent =
  | { kind: "call"; call: string; message: string; tool: string; atMs: number }
  | { kind: "result"; call: string; failed: boolean; atMs: number }
  | { kind: "user"; atMs: number };

export type SessionEvents = {
  /** 파일의 줄 차례다. 시각의 차례가 아닐 수 있다. */
  events: SessionEvent[];
  /** 호출과 결과 가운데 가장 늦은 시각이다. */
  lastMs: number | null;
  brokenLines: number;
};

type Fields = Record<string, unknown>;

const SESSION_EXTENSION = ".jsonl";

/** `origin`이 없는 줄 가운데 명령의 출력과 알림의 앞부분이다. */
const NOT_TYPED_PREFIXES = [
  "<local-command-",
  "<bash-stdout",
  "<bash-stderr",
  "<task-notification",
];

const textOf = (value: unknown) => (typeof value === "string" ? value : null);

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const fieldsOf = (value: unknown): Fields => (isFields(value) ? value : {});

const parseJson = (text: string): { value: unknown } | null => {
  try {
    return { value: JSON.parse(text) };
  } catch {
    return null;
  }
};

const blocksOf = (line: Fields, type: string): Fields[] => {
  const { content } = fieldsOf(line.message);
  if (!Array.isArray(content)) return [];

  return content.filter(isFields).filter((block) => block.type === type);
};

const messageText = (line: Fields) =>
  textOf(fieldsOf(line.message).content) ??
  textOf(blocksOf(line, "text")[0]?.text) ??
  "";

const isFromHuman = (origin: unknown) => fieldsOf(origin).kind === "human";

const isTypedText = (line: Fields) => {
  if (line.isMeta === true || line.isCompactSummary === true) return false;
  if (line.toolUseResult !== undefined) return false;
  if (line.origin !== undefined) return isFromHuman(line.origin);

  const text = messageText(line);

  return !NOT_TYPED_PREFIXES.some((prefix) => text.startsWith(prefix));
};

const isTypedWhileWorking = (line: Fields) => {
  const { type, origin } = fieldsOf(line.attachment);

  return type === "queued_command" && isFromHuman(origin);
};

const callEvent = (
  line: Fields,
  block: Fields,
  atMs: number,
): SessionEvent | null => {
  const message = textOf(fieldsOf(line.message).id);
  const call = textOf(block.id);
  const tool = textOf(block.name);
  if (message === null || call === null || tool === null) return null;

  return { kind: "call", call, message, tool, atMs };
};

const resultEvent = (block: Fields, atMs: number): SessionEvent | null => {
  const call = textOf(block.tool_use_id);
  if (call === null) return null;

  return { kind: "result", call, failed: block.is_error === true, atMs };
};

/** 꼭 있어야 할 값이 없는 행동은 `null`이다. */
const eventsOf = (line: Fields, atMs: number): (SessionEvent | null)[] => {
  switch (line.type) {
    case "assistant":
      return blocksOf(line, "tool_use").map((block) =>
        callEvent(line, block, atMs),
      );
    case "user": {
      const results = blocksOf(line, "tool_result");
      if (results.length > 0) {
        return results.map((block) => resultEvent(block, atMs));
      }

      return isTypedText(line) ? [{ kind: "user", atMs }] : [];
    }
    case "attachment":
      return isTypedWhileWorking(line) ? [{ kind: "user", atMs }] : [];
    default:
      return [];
  }
};

/** 깨진 줄은 `null`이다. */
const parseLine = (value: unknown): SessionEvent[] | null => {
  const line = fieldsOf(value);
  const atMs = Date.parse(textOf(line.timestamp) ?? "");
  const events = eventsOf(line, atMs);
  if (events.length === 0) return [];

  const complete = events.filter((event) => event !== null);
  const isBroken = Number.isNaN(atMs) || complete.length < events.length;

  return isBroken ? null : complete;
};

/** 줄을 차례로 읽다가 `pick`이 값을 내면 거기서 멈춘다. */
const findInFile = async (
  path: string,
  pick: (line: Fields) => string | null,
): Promise<string | null> => {
  const stream = createReadStream(path);

  try {
    for await (const text of createInterface({ input: stream })) {
      const found = pick(fieldsOf(parseJson(text)?.value));
      if (found !== null) return found;
    }

    return null;
  } catch {
    return null;
  } finally {
    stream.destroy();
  }
};

const sourceOf = (input: unknown): string | null => {
  if (input === undefined) return null;

  return textOf(fieldsOf(input).command) ?? JSON.stringify(input);
};

export const findSessionFiles = async (
  dir: string | null,
): Promise<Map<string, string>> => {
  if (dir === null) return new Map();

  const projects = await readdir(dir).catch(() => []);
  const paths = await Promise.all(
    projects.sort().map(async (project) => {
      const names = await readdir(join(dir, project)).catch(() => []);

      return names
        .filter((name) => name.endsWith(SESSION_EXTENSION))
        .map((name) => join(dir, project, name));
    }),
  );

  return new Map(
    paths.flat().map((path) => [basename(path, SESSION_EXTENSION), path]),
  );
};

export const findSubagentFiles = async (
  sessionFile: string,
): Promise<string[]> => {
  const dir = join(
    dirname(sessionFile),
    basename(sessionFile, SESSION_EXTENSION),
    "subagents",
  );
  const names = await readdir(dir).catch(() => []);

  return names
    .filter((name) => name.endsWith(SESSION_EXTENSION))
    .sort()
    .map((name) => join(dir, name));
};

export const readStartFolder = (file: string): Promise<string | null> =>
  findInFile(file, (line) => textOf(line.cwd));

export const readCallSource = (
  file: string,
  call: string,
): Promise<string | null> =>
  findInFile(file, (line) => {
    if (line.type !== "assistant") return null;

    const block = blocksOf(line, "tool_use").find(({ id }) => id === call);

    return sourceOf(block?.input);
  });

export const readSession = async (
  file: string,
): Promise<SessionEvents | null> => {
  const text = await readFile(file, "utf8").catch(() => null);
  if (text === null) return null;

  const parsed = splitLines(text).flatMap((line) => {
    const json = parseJson(line.text);
    if (json) return [parseLine(json.value)];

    return line.unterminated ? [] : [null];
  });
  const events = parsed.flatMap((line) => line ?? []);
  const lastMs = events
    .filter((event) => event.kind !== "user")
    .reduce((latest, { atMs }) => Math.max(latest, atMs), -Infinity);

  return {
    events,
    lastMs: lastMs === -Infinity ? null : lastMs,
    brokenLines: parsed.filter((line) => line === null).length,
  };
};
