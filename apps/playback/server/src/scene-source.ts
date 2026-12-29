import type {
  ActionSource,
  ApiErrorKey,
  Piece,
  SceneSourceResponse,
} from "./contract.ts";
import { createHookOf } from "./model/hook-rows.ts";
import { afterBlock, groupByCall } from "./model/scenes.ts";
import { firstFound } from "./sources/file-memory.ts";
import type { HookLog } from "./sources/hook-log.ts";
import {
  type Fields,
  fieldsOf,
  numberOf,
  textOf,
} from "./sources/log-lines.ts";
import type { RuleLog } from "./sources/rule-log.ts";
import {
  type Action,
  findSubagentFiles,
  readSessionTexts,
} from "./sources/session-log.ts";

type Logs = {
  ruleLog: RuleLog;
  hookLog: HookLog;
  sessionFiles: Map<string, string>;
};

const PIECE_LENGTH = 8000;
const PATH_KEYS = new Set(["file_path", "offset", "limit", "pages"]);

const pieceOf = (text: string): Piece => {
  const letters = Array.from(text);
  const cut = letters.length > PIECE_LENGTH;

  return {
    text: cut ? letters.slice(0, PIECE_LENGTH).join("") : text,
    length: letters.length,
    cut,
  };
};

const rangeOf = (input: Fields) => {
  const range = {
    offset: numberOf(input.offset),
    limit: numberOf(input.limit),
    pages: textOf(input.pages),
  };

  return Object.values(range).every((value) => value === null) ? null : range;
};

const actionSourceOf = ({ tool, input }: Action): ActionSource => {
  const fields = fieldsOf(input);
  const command = textOf(fields.command);
  const path = textOf(fields.file_path);
  const content = textOf(fields.content);
  const before = textOf(fields.old_string);
  const after = textOf(fields.new_string);

  if (command !== null) {
    return { tool, kind: "command", command: pieceOf(command) };
  }
  if (path !== null && content !== null) {
    return { tool, kind: "write", path, content: pieceOf(content) };
  }
  if (path !== null && before !== null && after !== null) {
    return {
      tool,
      kind: "edit",
      path,
      before: pieceOf(before),
      after: pieceOf(after),
    };
  }
  if (path !== null && Object.keys(fields).every((key) => PATH_KEYS.has(key))) {
    return { tool, kind: "path", path, range: rangeOf(fields) };
  }

  return {
    tool,
    kind: "input",
    path,
    input: pieceOf(JSON.stringify(input ?? null)),
  };
};

export const readSceneSource = async (
  { ruleLog, hookLog, sessionFiles }: Logs,
  call: string,
  now: () => Date,
): Promise<
  SceneSourceResponse | Extract<ApiErrorKey, "not-found" | "unreadable">
> => {
  const denyOfCall = groupByCall(ruleLog.denies);
  const denies = denyOfCall.get(call) ?? [];
  const [deny] = denies;
  if (deny === undefined) return "not-found";

  const sessionFile =
    deny.session === null ? undefined : sessionFiles.get(deny.session);
  if (sessionFile === undefined) return "unreadable";

  const texts = await firstFound(
    [sessionFile, ...(await findSubagentFiles(sessionFile))],
    (file) => readSessionTexts(file, call),
  );
  if (texts === null) return "unreadable";

  const { session, actions, said } = texts;
  const after = afterBlock({
    call,
    denies,
    session,
    rowOf: createHookOf({ denies: ruleLog.denies, hookLines: hookLog.lines }),
    denyOfCall,
    now: now(),
  });
  const blocked = actions.get(call);
  if (after === null || blocked === undefined) return "unreadable";

  const { next, results } = after;
  const nextAction = "none" in next ? next : actions.get(next.call);
  if (nextAction === undefined) return "unreadable";

  return {
    call,
    blocked: actionSourceOf(blocked),
    said: said === null ? { none: "no-record" } : pieceOf(said),
    next: "none" in nextAction ? nextAction : actionSourceOf(nextAction),
    results,
  };
};
