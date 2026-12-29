import { createReadStream } from "node:fs";
import { readdir } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { createInterface } from "node:readline";
import {
  type Fields,
  fieldsOf,
  isFields,
  parseJson,
  readLines,
  textOf,
} from "./log-lines.ts";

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

/** `input`은 도구에 준 값이고 꼴이 도구마다 다르다. */
export type Action = { tool: string; input: unknown };

export type SessionTexts = {
  session: SessionEvents;
  /** 막힌 호출과 그 뒤의 호출이다. 부른 번호에서 간다. */
  actions: Map<string, Action>;
  /** 막힌 호출의 결과 줄이 없으면 `null`이다. */
  said: string | null;
};

const SESSION_EXTENSION = ".jsonl";

/** `origin`이 없는 줄 가운데 명령의 출력과 알림의 앞부분이다. */
const NOT_TYPED_PREFIXES = [
  "<local-command-",
  "<bash-stdout",
  "<bash-stderr",
  "<task-notification",
];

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

const resultText = ({ content }: Fields): string => {
  if (!Array.isArray(content)) return textOf(content) ?? "";

  return content
    .filter(isFields)
    .flatMap(({ type, text }) => (type === "text" ? (textOf(text) ?? []) : []))
    .join("\n");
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

export const readStartFolder = async (file: string): Promise<string | null> => {
  const stream = createReadStream(file);

  try {
    for await (const text of createInterface({ input: stream })) {
      const folder = textOf(fieldsOf(parseJson(text)?.value).cwd);
      if (folder !== null) return folder;
    }

    return null;
  } catch {
    return null;
  } finally {
    stream.destroy();
  }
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

const collectEvents = async (
  file: string,
  see: (line: Fields) => void,
): Promise<SessionEvents | null> => {
  const events: SessionEvent[] = [];
  let brokenLines = 0;

  try {
    for await (const { text, unterminated } of readLines(file)) {
      const json = parseJson(text);
      const parsed = json && parseLine(json.value);
      if (parsed) {
        events.push(...parsed);
        see(fieldsOf(json.value));
      } else if (json || !unterminated) brokenLines += 1;
    }
  } catch {
    return null;
  }

  const lastMs = events
    .filter((event) => event.kind !== "user")
    .reduce((latest, { atMs }) => Math.max(latest, atMs), -Infinity);

  return {
    events,
    lastMs: lastMs === -Infinity ? null : lastMs,
    brokenLines,
  };
};

export const readSession = (file: string): Promise<SessionEvents | null> =>
  collectEvents(file, () => undefined);

/** 막힌 호출이 그 파일에 없으면 `null`이다. 글이 들어 있으니 부르는 쪽은 값을 담아 두지 않는다. */
export const readSessionTexts = async (
  file: string,
  blocked: string,
): Promise<SessionTexts | null> => {
  const actions = new Map<string, Action>();
  let said: string | null = null;

  const session = await collectEvents(file, (line) => {
    if (line.type === "user") {
      const result = blocksOf(line, "tool_result").find(
        ({ tool_use_id }) => tool_use_id === blocked,
      );
      if (result) said ??= resultText(result);
    }
    if (line.type !== "assistant") return;

    for (const { id, name, input } of blocksOf(line, "tool_use")) {
      const call = textOf(id);
      const tool = textOf(name);
      if (call === null || tool === null || actions.has(call)) continue;
      if (call === blocked || actions.size > 0) {
        actions.set(call, { tool, input });
      }
    }
  });

  return session && actions.has(blocked) ? { session, actions, said } : null;
};
