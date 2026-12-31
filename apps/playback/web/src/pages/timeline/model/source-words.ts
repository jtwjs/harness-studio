import type { SceneSourceResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

import { FOLDED_LINES } from "../config/timeline.ts";

export type ActionSource = SceneSourceResponse["blocked"];
export type Piece = Extract<ActionSource, { kind: "command" }>["command"];
type ReadRange = Extract<ActionSource, { kind: "path" }>["range"];

const letterCount = (count: number) => `${formatCount(count)}자`;

export const cutNoteOf = ({ text, length, cut }: Piece): string | undefined =>
  cut
    ? `앞 ${letterCount([...text].length)}만 보인다. 전체는 ${letterCount(length)}다`
    : undefined;

export const sizeOf = ({ length }: Piece): string => letterCount(length);

/** 400px 상세 칸의 한 줄에 드는 고정폭 글자의 수다. */
const LINE_LETTERS = 36;

const letterWidth = (letter: string) => (letter > "\u2e7f" ? 2 : 1);

const wrappedLines = (line: string) => {
  const width = [...line].reduce((sum, letter) => sum + letterWidth(letter), 0);

  return Math.max(1, Math.ceil(width / LINE_LETTERS));
};

/** 화면에서 세 줄을 넘을 글인지 글자의 수로 어림한다. */
export const guessLong = ({ text }: Piece): boolean =>
  text
    .trimEnd()
    .split("\n")
    .reduce((sum, line) => sum + wrappedLines(line), 0) > FOLDED_LINES;

const HOOK_HEAD = /^[A-Za-z]+:\S+ hook error: \[.*?\]: */;

/** 훅의 글 앞에 도구가 붙인 머리말을 뺀다. */
export const withoutHookHead = (said: Piece): Piece => {
  const text = said.text.replace(HOOK_HEAD, "");

  return {
    ...said,
    text,
    length: said.length - ([...said.text].length - [...text].length),
  };
};

const rangeWords = (range: ReadRange) =>
  range === null
    ? []
    : [
        ...(range.offset === null ? [] : [`${range.offset}번째 줄부터`]),
        ...(range.limit === null ? [] : [`${range.limit}줄`]),
        ...(range.pages === null ? [] : [`${range.pages}쪽`]),
      ];

export const readPathWords = ({
  path,
  range,
}: Extract<ActionSource, { kind: "path" }>): string => {
  const words = rangeWords(range).join(" ");

  return words === "" ? path : `${path} · ${words}`;
};

/** 한 줄로 자를 글이다. */
export const sourceLine = (source: ActionSource): string => {
  if (source.kind === "command") return source.command.text;
  if (source.kind === "path") return readPathWords(source);
  if (source.kind === "input") {
    return source.path ?? `${source.tool} ${source.input.text}`;
  }

  return source.path;
};
