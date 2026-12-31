import { formatLength, STAGE_WORDS } from "@/entities/day";
import {
  AGAIN_WORD,
  BLOCKED_WORD,
  hookWord,
  NEXT_WORDS,
} from "@/entities/rule";
import type { BlockRun, PeriodViolation, PeriodWork } from "@/shared/api";

export type RunLineContent = {
  kind: "run";
  key: string;
  /** 첫 막힘의 때다. */
  atMs: number;
  /** 첫 막힘의 행동이다. */
  call: string;
  hook: string;
  count: number;
  /** 도구와, 이어 막혔으면 번수와 사이다. */
  note: string;
  /** 막힘의 차례다. */
  blocks: { words: string; isAgain: boolean }[];
  end: string;
};

export type JudgedLineContent = {
  kind: "judged";
  key: string;
  atMs: number;
  /** 판정한 대상이다. */
  target: string;
  rules: string[];
};

export type DetailLine = RunLineContent | JudgedLineContent;

const AGAIN = { words: AGAIN_WORD, isAgain: true };
const BLOCKED = { words: BLOCKED_WORD, isAgain: false };

const runLine = (
  { hook, tool, blocks, end }: BlockRun,
  index: number,
): RunLineContent[] => {
  const [first] = blocks;
  const last = blocks.at(-1);
  if (!first || !last) return [];

  const atMs = Date.parse(first.at);
  const agains = blocks.filter(({ again }) => again).map(() => AGAIN);

  return [
    {
      kind: "run",
      key: `run ${first.call} ${index}`,
      atMs,
      call: first.call,
      hook: hookWord(hook),
      count: blocks.length,
      note:
        blocks.length === 1
          ? tool
          : `${tool} · ${blocks.length}번 · ${formatLength(Date.parse(last.at) - atMs)} 사이`,
      blocks: agains.length > 0 ? agains : [BLOCKED],
      end: NEXT_WORDS[end].word,
    },
  ];
};

/** 때와 판정한 대상이 같은 위반은 판정 하나다. */
const judgedLines = (violations: PeriodViolation[]): JudgedLineContent[] => {
  const judged = Map.groupBy(violations, ({ at, stage }) => `${at} ${stage}`);

  return [...judged].flatMap(([key, [first, ...rest]]) =>
    first
      ? [
          {
            kind: "judged" as const,
            key: `judged ${key}`,
            atMs: Date.parse(first.at),
            target: STAGE_WORDS[first.stage],
            rules: [first, ...rest].map(({ rule }) => rule),
          },
        ]
      : [],
  );
};

export const detailLines = ({
  runs,
  violations,
}: Pick<PeriodWork, "runs" | "violations">): DetailLine[] =>
  [...runs.flatMap(runLine), ...judgedLines(violations)].toSorted(
    (one, other) => one.atMs - other.atMs,
  );
