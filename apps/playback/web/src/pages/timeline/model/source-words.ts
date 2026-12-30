import type { SceneSourceResponse } from "@/shared/api";

export type ActionSource = SceneSourceResponse["blocked"];
export type Piece = Extract<ActionSource, { kind: "command" }>["command"];
type ReadRange = Extract<ActionSource, { kind: "path" }>["range"];

const letterCount = (count: number) => `${count.toLocaleString("ko-KR")}자`;

export const cutNoteOf = ({ text, length, cut }: Piece): string | undefined =>
  cut
    ? `앞 ${letterCount([...text].length)}만 보인다. 전체는 ${letterCount(length)}다`
    : undefined;

export const sizeOf = ({ length }: Piece): string => letterCount(length);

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
