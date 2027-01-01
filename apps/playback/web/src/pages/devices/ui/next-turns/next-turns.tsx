import { NO_COUNT_WORDS } from "@/entities/day";
import { NEXT_WORDS } from "@/entities/rule";
import type { Count, NextCounts } from "@/shared/api";

import { TailCounts } from "../tail-counts";

interface NextTurnsProps {
  /** 받는 중이면 `null`이다. */
  received: {
    nextCounts: NextCounts;
    /** 모든 훅의 막음이다. */
    blocks: Count;
  } | null;
  /** 그래프의 오른쪽에 설 때의 폭(px)이다. 그래프 아래에 쌓으면 없다. */
  width?: number;
}

export const NextTurns = ({ received, width }: NextTurnsProps) => (
  <TailCounts
    title="바로 다음 차례"
    items={
      received &&
      received.nextCounts.map(({ next, blocked }) => ({
        key: next,
        word: NEXT_WORDS[next].word,
        count: blocked,
      }))
    }
    empty={received && noNextWords(received.blocks)}
    width={width}
  />
);

const noNextWords = (blocks: Count): string =>
  "value" in blocks ? "막음 없음" : NO_COUNT_WORDS[blocks.none];
