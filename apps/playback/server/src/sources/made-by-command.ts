/**
 * 셸 글에서 명령의 자리에 온 커밋과 PR의 명령을 찾는다. 셸을 다 풀지 않는다.
 * 별칭 · 변수 · `eval` · `sh -c`에 준 글 · 큰따옴표 안의 `$(…)` 속 명령과, `sudo`처럼 다른 명령을 부르는 명령의 뒤는 보지 못한다.
 */
import type { MadeKey } from "../contract.ts";

const MAKERS: { words: string[]; made: MadeKey }[] = [
  { words: ["git", "commit"], made: "commit" },
  { words: ["gh", "pr", "create"], made: "pr" },
  { words: ["gh", "pr", "merge"], made: "merge" },
];
/** 부른 때에 만들지 않게 하는 옵션이다. `--auto`는 예약만 한다. */
const NOT_NOW_OPTIONS = new Set(["--dry-run", "--help", "-h", "--auto"]);
/** 하위 명령의 앞에 올 수 있고, 값을 다음 낱말로 받는 옵션이다. */
const OPTIONS_WITH_VALUE = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "-R",
  "--repo",
]);
/** 뒤에 다시 명령이 오는 셸의 낱말이다. */
const LEADING_WORDS = new Set([
  "if",
  "then",
  "elif",
  "else",
  "while",
  "until",
  "do",
  "time",
  "!",
  "{",
]);

const ASSIGNMENT = /^\w+\+?=/;
/** 첫 줄의 나머지는 `rest`로 남긴다. */
const HEREDOC =
  /(?<!<)<<-?[ \t]*(?<quote>['"\\]?)(?<end>[\w-]+)['"]?(?<rest>[^\n]*)\n(?:[\s\S]*?\n)?[ \t]*\k<end>[ \t]*(?=\n|$)/g;
/** 줄 잇기와 주석은 이름 없이 맞춰 버린다. 낱말은 따옴표를 떼지 않은 글이다. */
const TOKEN =
  /\\\n|#[^\n]*|[<>]+&?|(?<separator>[;&|()\n`])|(?<word>(?:\\[^\n]|'[^']*'|"(?:\\[\s\S]|[^"\\])*"|[^\s;&|()<>'"\\`])+)/g;

const commandsOf = (text: string): string[][] => {
  const commands: string[][] = [[]];
  for (const { groups } of text.replace(HEREDOC, "$<rest>").matchAll(TOKEN)) {
    if (groups?.separator !== undefined) commands.push([]);
    if (groups?.word !== undefined) commands.at(-1)?.push(groups.word);
  }

  return commands;
};

const withoutLeading = (words: string[]) => {
  const start = words.findIndex(
    (word) => !ASSIGNMENT.test(word) && !LEADING_WORDS.has(word),
  );

  return start === -1 ? [] : words.slice(start);
};

const withoutOptions = (words: string[]) =>
  words.filter(
    (word, index) =>
      !word.startsWith("-") && !OPTIONS_WITH_VALUE.has(words[index - 1] ?? ""),
  );

const madeByWords = (words: string[]): MadeKey[] => {
  if (words.some((word) => NOT_NOW_OPTIONS.has(word))) return [];

  const named = withoutOptions(withoutLeading(words));

  return MAKERS.filter((maker) =>
    maker.words.every((word, index) => named[index] === word),
  ).map(({ made }) => made);
};

/** 종류마다 하나다. */
export const madeByCommand = (command: string): MadeKey[] => [
  ...new Set(commandsOf(command).flatMap(madeByWords)),
];
