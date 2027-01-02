import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import type { MadeKey } from "../contract.ts";
import { type BlockedBy, readBlockedBy } from "./blocked-by.ts";
import { gitHubRepoOf, pullRequestKey } from "./github-repo.ts";
import {
  type Fields,
  fieldsOf,
  isFields,
  type LogLine,
  parseJson,
  readLines,
  textOf,
} from "./log-lines.ts";
import { madeByCommand } from "./made-by-command.ts";

type Place = {
  branch: string | null;
  /** 그 줄을 쓸 때의 작업 폴더다. 경로 전체다. */
  folder: string | null;
};

export type SessionEvent =
  | ({
      kind: "call";
      call: string;
      message: string;
      tool: string;
      atMs: number;
      /** 경로를 뺀 파일이나 폴더의 이름이다. */
      targetName: string | null;
      /** 명령이 만들려 한 것이다. 만들었는지는 결과를 봐야 안다. */
      tried: readonly MadeKey[];
    } & Place)
  | {
      kind: "result";
      call: string;
      failed: boolean;
      /** 허락과 거절을 가르지 않는다. */
      userDecided: boolean;
      /** 훅이 막은 결과가 아니면 `null`이다. */
      blockedBy: BlockedBy | null;
      /** 결과에 적힌 만든 것이다. 만들었어도 안 적힌 결과가 많다. */
      recorded: readonly MadeKey[];
      /** 결과에 적힌, 새로 만든 PR의 「레포#번호」다. 합친 PR이거나 GitHub의 주소가 없으면 `null`이다. */
      madePr: string | null;
      /** 참이면 이 결과의 때에도 셸이 돌고 있다. 끝은 `background-end`에 있다. */
      background: boolean;
      atMs: number;
    }
  | { kind: "background-end"; call: string; atMs: number }
  | ({ kind: "user"; atMs: number } & Place);

export type SessionEvents = {
  /** 파일의 줄 차례다. 시각의 차례가 아닐 수 있다. */
  events: SessionEvent[];
  /** 호출과 결과 가운데 가장 늦은 시각이다. */
  lastMs: number | null;
  brokenLines: number;
};

/** `input`은 도구에 준 값이고 꼴이 도구마다 다르다. */
export type Action = { tool: string; input: unknown };

/** 에이전트가 행동 바로 앞에 한 말이다. 훅이 보인 글이 아니다. */
export type Speech = {
  text: string;
  /** 이 말과 다음 말 사이에 같은 응답에서 부른 행동의 수다. */
  calls: number;
};

export type FirstFacts = {
  /** 경로 전체다. */
  startFolder: string | null;
  /** 사람이 친 첫 글에 처음 나온 글 파일의 이름이다. 경로는 뺀다. */
  briefName: string | null;
};

export type SessionTexts = {
  session: SessionEvents;
  /** 막힌 호출과 그 뒤의 호출이다. 부른 번호에서 간다. */
  actions: Map<string, Action>;
  /** 막힌 호출의 것이다. 없으면 `null`이다. */
  speech: Speech | null;
  /** 막힌 호출의 결과 줄이 없으면 `null`이다. */
  said: string | null;
};

/** 줄에서 값을 추리는 코드를 고쳐 나오는 값이 달라지면 올린다. 색인이 이 수로 다시 읽을 파일을 안다. */
export const READER_VERSION = 5;

const SESSION_EXTENSION = ".jsonl";
const HELPER_FOLDER = "subagents";
const AGENT_INFO_EXTENSION = ".meta.json";
export const SHELL_TOOL = "Bash";

/** 결과의 `pr.action`에서 간다. */
const MADE_BY_PR_ACTION = new Map<string, MadeKey>([
  ["created", "pr"],
  ["merged", "merge"],
]);

/** 이름의 길이를 묶어, 빈칸 없는 긴 글에서 느려지지 않게 한다. */
const BRIEF_NAME = /[^\s/\\"'`()<>[\]@:,]{1,255}?\.md(?![\w-]|\.\w)/;

const TASK_NOTICE_PREFIX = "<task-notification";
const NOTICE_CALL = /<tool-use-id>([^<]+)<\/tool-use-id>/;

/** `origin`이 없는 줄 가운데 명령의 출력과 알림의 앞부분이다. */
const NOT_TYPED_PREFIXES = [
  "<local-command-",
  "<bash-stdout",
  "<bash-stderr",
  TASK_NOTICE_PREFIX,
];

const contentOf = (line: Fields): Fields[] => {
  const { content } = fieldsOf(line.message);

  return Array.isArray(content) ? content.filter(isFields) : [];
};

const blocksOf = (line: Fields, type: string): Fields[] =>
  contentOf(line).filter((block) => block.type === type);

const messageOf = (line: Fields) => textOf(fieldsOf(line.message).id);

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

const placeOf = (line: Fields): Place => ({
  branch: textOf(line.gitBranch),
  folder: textOf(line.cwd),
});

const targetNameOf = (input: unknown) => {
  const { file_path, notebook_path, path } = fieldsOf(input);
  const target = textOf(file_path) ?? textOf(notebook_path) ?? textOf(path);
  const name = basename(target ?? "");

  return name === "" ? null : name;
};

const triedOf = (tool: string, input: unknown): MadeKey[] =>
  tool === SHELL_TOOL
    ? madeByCommand(textOf(fieldsOf(input).command) ?? "")
    : [];

const gitOperationOf = (line: Fields) =>
  fieldsOf(fieldsOf(line.toolUseResult).gitOperation);

const recordedOf = (line: Fields): MadeKey[] => {
  const { commit, pr } = gitOperationOf(line);
  const madePr = MADE_BY_PR_ACTION.get(textOf(fieldsOf(pr).action) ?? "");

  return [
    ...(isFields(commit) ? (["commit"] as const) : []),
    ...(madePr === undefined ? [] : [madePr]),
  ];
};

const madePrOf = (line: Fields): string | null => {
  const { action, number, url } = fieldsOf(gitOperationOf(line).pr);
  const repo = gitHubRepoOf(textOf(url) ?? "");
  const isMade =
    action === "created" &&
    typeof number === "number" &&
    Number.isSafeInteger(number) &&
    number >= 1;

  return isMade && repo !== null ? pullRequestKey(repo, number) : null;
};

const callEvent = (
  line: Fields,
  block: Fields,
  atMs: number,
): SessionEvent | null => {
  const message = messageOf(line);
  const call = textOf(block.id);
  const tool = textOf(block.name);
  if (message === null || call === null || tool === null) return null;

  return {
    kind: "call",
    call,
    message,
    tool,
    atMs,
    targetName: targetNameOf(block.input),
    tried: triedOf(tool, block.input),
    ...placeOf(line),
  };
};

const userEvent = (line: Fields, atMs: number): SessionEvent => ({
  kind: "user",
  atMs,
  ...placeOf(line),
});

const isUserDecided = (line: Fields) => {
  const source = textOf(fieldsOf(line.permissionDecision).source);

  return source !== null && source.startsWith("user_");
};

const isInBackground = (line: Fields) =>
  textOf(fieldsOf(line.toolUseResult).backgroundTaskId) !== null;

const resultText = ({ content }: Fields): string => {
  if (!Array.isArray(content)) return textOf(content) ?? "";

  return content
    .filter(isFields)
    .flatMap(({ type, text }) => (type === "text" ? (textOf(text) ?? []) : []))
    .join("\n");
};

const resultEvent = (
  line: Fields,
  block: Fields,
  atMs: number,
  outsidePhrases: string[],
): SessionEvent | null => {
  const call = textOf(block.tool_use_id);
  if (call === null) return null;
  const failed = block.is_error === true;

  return {
    kind: "result",
    call,
    failed,
    userDecided: isUserDecided(line),
    blockedBy: failed ? readBlockedBy(resultText(block), outsidePhrases) : null,
    recorded: recordedOf(line),
    madePr: madePrOf(line),
    background: isInBackground(line),
    atMs,
  };
};

const backgroundEndsIn = (line: Fields, atMs: number): SessionEvent[] => {
  const notice = textOf(line.content) ?? "";
  if (line.operation !== "enqueue" || !notice.startsWith(TASK_NOTICE_PREFIX)) {
    return [];
  }
  const call = NOTICE_CALL.exec(notice)?.[1];

  return call === undefined ? [] : [{ kind: "background-end", call, atMs }];
};

/** 꼭 있어야 할 값이 없는 행동은 `null`이다. */
const eventsOf = (
  line: Fields,
  atMs: number,
  outsidePhrases: string[],
): (SessionEvent | null)[] => {
  switch (line.type) {
    case "assistant":
      return blocksOf(line, "tool_use").map((block) =>
        callEvent(line, block, atMs),
      );
    case "user": {
      const results = blocksOf(line, "tool_result");
      if (results.length > 0) {
        return results.map((block) =>
          resultEvent(line, block, atMs, outsidePhrases),
        );
      }

      return isTypedText(line) ? [userEvent(line, atMs)] : [];
    }
    case "attachment":
      return isTypedWhileWorking(line) ? [userEvent(line, atMs)] : [];
    case "queue-operation":
      return backgroundEndsIn(line, atMs);
    default:
      return [];
  }
};

/** 깨진 줄은 `null`이다. */
const parseLine = (
  value: unknown,
  outsidePhrases: string[],
): SessionEvent[] | null => {
  const line = fieldsOf(value);
  const atMs = Date.parse(textOf(line.timestamp) ?? "");
  const events = eventsOf(line, atMs, outsidePhrases);
  if (events.length === 0) return [];

  const complete = events.filter((event) => event !== null);
  const isBroken = Number.isNaN(atMs) || complete.length < events.length;

  return isBroken ? null : complete;
};

const isTypedLine = (line: Fields) =>
  line.type === "user" &&
  blocksOf(line, "tool_result").length === 0 &&
  isTypedText(line);

export type SessionLine = {
  /** 줄의 글이 그대로 들어 있어 담아 두지 않는다. */
  fields: Fields;
  events: SessionEvent[];
  broken: boolean;
};

/** 토막을 안 넘기면 따로 둔 훅이 막은 결과를 모르는 훅으로 가른다. */
export const parseSessionLine = (
  { text, unterminated }: LogLine,
  outsidePhrases: string[] = [],
): SessionLine => {
  const json = parseJson(text);
  const events = json && parseLine(json.value, outsidePhrases);

  return {
    fields: fieldsOf(json?.value),
    events: events ?? [],
    broken: events === null && (json !== null || !unterminated),
  };
};

export type FoundFacts = {
  startFolder: string | null;
  /** 사람이 친 글이 아직 나오지 않았으면 `null`이다. */
  firstTyped: { briefName: string | null } | null;
};

export const NOTHING_FOUND: FoundFacts = {
  startFolder: null,
  firstTyped: null,
};

const firstTypedIn = (line: Fields): FoundFacts["firstTyped"] =>
  isTypedLine(line)
    ? { briefName: BRIEF_NAME.exec(messageText(line))?.[0] ?? null }
    : null;

export const addFacts = (
  { startFolder, firstTyped }: FoundFacts,
  line: Fields,
): FoundFacts => ({
  startFolder: startFolder ?? textOf(line.cwd),
  firstTyped: firstTyped ?? firstTypedIn(line),
});

export const factsFrom = ({
  startFolder,
  firstTyped,
}: FoundFacts): FirstFacts => ({
  startFolder,
  briefName: firstTyped?.briefName ?? null,
});

/** 읽지 못한 파일의 값은 모두 `null`이다. */
export const readFirstFacts = async (file: string): Promise<FirstFacts> => {
  let found = NOTHING_FOUND;

  try {
    for await (const line of readLines(file)) {
      found = addFacts(found, parseSessionLine(line).fields);
      if (found.startFolder !== null && found.firstTyped !== null) break;
    }
  } catch {
    return factsFrom(NOTHING_FOUND);
  }

  return factsFrom(found);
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

const subagentFolderOf = (sessionFile: string) =>
  join(
    dirname(sessionFile),
    basename(sessionFile, SESSION_EXTENSION),
    HELPER_FOLDER,
  );

/** 파일이 있는지는 보지 않는다. 번호가 다른 폴더를 가리킬 수 있으면 `null`이다. */
export const subagentFileOf = (
  sessionFile: string,
  agent: string,
): string | null =>
  /[/\\\0]/.test(agent)
    ? null
    : join(subagentFolderOf(sessionFile), `agent-${agent}${SESSION_EXTENSION}`);

export const findSubagentFiles = async (
  sessionFile: string,
): Promise<string[]> => {
  const dir = subagentFolderOf(sessionFile);
  const names = await readdir(dir).catch(() => []);

  return names
    .filter((name) => name.endsWith(SESSION_EXTENSION))
    .sort()
    .map((name) => join(dir, name));
};

export const isSubagentFile = (path: string) =>
  basename(dirname(path)) === HELPER_FOLDER;

/** 맡긴 에이전트의 파일이면 맡긴 세션이다. */
export const sessionOfFile = (path: string): string =>
  isSubagentFile(path)
    ? basename(dirname(dirname(path)))
    : basename(path, SESSION_EXTENSION);

/** 이 에이전트를 맡긴 호출의 번호다. */
export const readDelegatingCall = async (
  agentFile: string,
): Promise<string | null> => {
  const infoFile = join(
    dirname(agentFile),
    `${basename(agentFile, SESSION_EXTENSION)}${AGENT_INFO_EXTENSION}`,
  );
  const text = await readFile(infoFile, "utf8").catch(() => "");

  return textOf(fieldsOf(parseJson(text)?.value).toolUseId);
};

const withoutRepeatedCalls = (events: SessionEvent[]) => {
  const seen = new Set<string>();

  return events.filter((event) => {
    if (event.kind !== "call") return true;
    if (seen.has(event.call)) return false;
    seen.add(event.call);

    return true;
  });
};

/** `read`는 파일의 줄 차례다. */
export const sessionOf = (
  read: SessionEvent[],
  brokenLines: number,
): SessionEvents => {
  const events = withoutRepeatedCalls(read);
  const lastMs = events
    .filter(({ kind }) => kind === "call" || kind === "result")
    .reduce((latest, { atMs }) => Math.max(latest, atMs), -Infinity);

  return {
    events,
    lastMs: lastMs === -Infinity ? null : lastMs,
    brokenLines,
  };
};

const collectEvents = async (
  file: string,
  see: (line: Fields) => void,
): Promise<SessionEvents | null> => {
  const read: SessionEvent[] = [];
  let brokenLines = 0;

  try {
    for await (const line of readLines(file)) {
      const { fields, events, broken } = parseSessionLine(line);
      read.push(...events);
      if (broken) brokenLines += 1;
      else see(fields);
    }
  } catch {
    return null;
  }

  return sessionOf(read, brokenLines);
};

export const readSession = (file: string): Promise<SessionEvents | null> =>
  collectEvents(file, () => undefined);

const actionsIn = (line: Fields): (Action & { call: string })[] =>
  line.type === "assistant"
    ? blocksOf(line, "tool_use").flatMap(({ id, name, input }) => {
        const call = textOf(id);
        const tool = textOf(name);

        return call === null || tool === null ? [] : [{ call, tool, input }];
      })
    : [];

/** 지금 읽는 응답에서 마지막으로 들은 말과, 그 뒤에 부른 행동이다. */
type Heard = {
  message: string | null;
  text: string | null;
  calls: readonly string[];
  /** 찾는 행동의 말과 수가 정해져 더 들을 것이 없다. */
  settled: boolean;
};

const NOTHING_HEARD: Heard = {
  message: null,
  text: null,
  calls: [],
  settled: false,
};

const hearBlock = (heard: Heard, block: Fields, wanted: string): Heard => {
  if (heard.settled) return heard;

  const text = block.type === "text" ? textOf(block.text) : null;
  if (text !== null && text.trim() !== "") {
    return heard.calls.includes(wanted)
      ? { ...heard, settled: true }
      : { ...heard, text, calls: [] };
  }

  const call = block.type === "tool_use" ? textOf(block.id) : null;

  return call === null || heard.calls.includes(call)
    ? heard
    : { ...heard, calls: [...heard.calls, call] };
};

/** 깨지지 않은 줄을 파일의 차례로 받는다. 응답 번호가 없는 줄은 어느 응답의 것인지 몰라 건너뛴다. */
const hearLine = (heard: Heard, line: Fields, wanted: string): Heard => {
  const message = messageOf(line);
  if (heard.settled || line.type !== "assistant" || message === null) {
    return heard;
  }

  const isNewMessage = message !== heard.message;
  if (isNewMessage && heard.calls.includes(wanted)) {
    return { ...heard, settled: true };
  }

  return contentOf(line).reduce<Heard>(
    (latest, block) => hearBlock(latest, block, wanted),
    isNewMessage ? { ...NOTHING_HEARD, message } : heard,
  );
};

/** 찾는 행동까지 들은 뒤에만 부른다. */
const speechFrom = ({ text, calls }: Heard): Speech | null =>
  text === null ? null : { text, calls: calls.length };

/** 그 행동이 없거나 파일을 못 읽으면 `null`이다. 글이 들어 있으니 부르는 쪽은 값을 담아 두지 않는다. */
export const readAction = async (
  file: string,
  wanted: string,
): Promise<{ action: Action; speech: Speech | null } | null> => {
  let action: Action | null = null;
  let heard = NOTHING_HEARD;

  try {
    for await (const line of readLines(file)) {
      const { fields, broken } = parseSessionLine(line);
      if (broken) continue;
      action ??= actionsIn(fields).find(({ call }) => call === wanted) ?? null;
      heard = hearLine(heard, fields, wanted);
      if (heard.settled) break;
    }
  } catch {
    return null;
  }

  return action && { action, speech: speechFrom(heard) };
};

/** 에이전트가 쓴 글이고 파일의 차례다. 파일을 못 읽으면 비어 있다. 부르는 쪽은 값을 담아 두지 않는다. */
export const readSaidTexts = async (file: string): Promise<string[]> => {
  const texts: string[] = [];
  const session = await collectEvents(file, (line) => {
    if (line.type !== "assistant") return;
    texts.push(
      ...blocksOf(line, "text").flatMap(({ text }) => textOf(text) ?? []),
    );
  });

  return session === null ? [] : texts;
};

/** 막힌 호출이 그 파일에 없으면 `null`이다. 글이 들어 있으니 부르는 쪽은 값을 담아 두지 않는다. */
export const readSessionTexts = async (
  file: string,
  blocked: string,
): Promise<SessionTexts | null> => {
  const actions = new Map<string, Action>();
  let said: string | null = null;
  let heard = NOTHING_HEARD;

  const session = await collectEvents(file, (line) => {
    if (line.type === "user") {
      const result = blocksOf(line, "tool_result").find(
        ({ tool_use_id }) => tool_use_id === blocked,
      );
      if (result) said ??= resultText(result);
    }
    heard = hearLine(heard, line, blocked);
    for (const { call, ...action } of actionsIn(line)) {
      if (actions.has(call)) continue;
      if (call === blocked || actions.size > 0) actions.set(call, action);
    }
  });

  return session && actions.has(blocked)
    ? { session, actions, speech: speechFrom(heard), said }
    : null;
};
