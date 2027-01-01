import type {
  ActionSource,
  ActionSourceResponse,
  ActionWords,
  ApiErrorKey,
  Piece,
} from "./contract.ts";
import {
  type Fields,
  fieldsOf,
  numberOf,
  textOf,
} from "./sources/log-lines.ts";
import { type Action, readAction, type Speech } from "./sources/session-log.ts";

const PIECE_LENGTH = 8000;
const PATH_KEYS = new Set(["file_path", "offset", "limit", "pages"]);

export const pieceOf = (text: string): Piece => {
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

export const actionSourceOf = ({ tool, input }: Action): ActionSource => {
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

export const actionWordsOf = (
  { input }: Action,
  speech: Speech | null,
): ActionWords => {
  const description = textOf(fieldsOf(input).description)?.trim() ?? "";

  return {
    description: description === "" ? null : description,
    speech: speech && { text: pieceOf(speech.text), calls: speech.calls },
  };
};

/** 글이 들어 있으니 부르는 쪽은 값을 담아 두지 않는다. */
export const readActionSource = async (
  file: string,
  call: string,
): Promise<ActionSourceResponse | Extract<ApiErrorKey, "unreadable">> => {
  const found = await readAction(file, call);
  if (found === null) return "unreadable";

  const { action, speech } = found;

  return {
    call,
    action: actionSourceOf(action),
    ...actionWordsOf(action, speech),
  };
};
