import type { SceneSourceResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

export type ActionSource = SceneSourceResponse["blocked"];
export type Piece = Extract<ActionSource, { kind: "command" }>["command"];
type ReadRange = Extract<ActionSource, { kind: "path" }>["range"];

const letterCount = (count: number) => `${formatCount(count)}자`;

export const cutNoteOf = ({ text, length, cut }: Piece): string | undefined =>
  cut
    ? `앞 ${letterCount([...text].length)}만 보인다. 전체는 ${letterCount(length)}다`
    : undefined;

export const sizeOf = ({ length }: Piece): string => letterCount(length);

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
