import { type ActionSource, type Piece, readPathWords } from "@/entities/rule";
import { failureReason } from "@/widgets/app-shell";

import { FOLDED_LINES } from "../config/timeline.ts";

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

/** 한 줄로 자를 글이다. */
export const sourceLine = (source: ActionSource): string => {
  if (source.kind === "command") return source.command.text;
  if (source.kind === "path") return readPathWords(source);
  if (source.kind === "input") {
    return source.path ?? `${source.tool} ${source.input.text}`;
  }

  return source.path;
};

export const sourceFailure = (error: Error) => ({
  title: "원문을 받지 못했다",
  reason: failureReason(error),
});
