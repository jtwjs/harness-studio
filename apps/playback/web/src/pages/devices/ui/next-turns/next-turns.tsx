import { NO_COUNT_WORDS } from "@/entities/day";
import { NEXT_WORDS } from "@/entities/rule";
import type { Count, NextCounts } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { Skeleton } from "@/shared/ui/skeleton";

const TITLE = "바로 다음 차례";
const LOADING_ROWS = [40, 24, 88, 24];

interface NextTurnsProps {
  /** 받는 중이면 `null`이다. */
  received: {
    nextCounts: NextCounts;
    /** 모든 훅의 막음이다. */
    blocks: Count;
    /** 프로젝트를 몰라 뺀 막음의 수다. */
    noProjectBlocks: number;
  } | null;
  /** 그래프의 오른쪽에 설 때의 폭(px)이다. 그래프 아래에 쌓으면 없다. */
  width?: number;
}

export const NextTurns = ({ received, width }: NextTurnsProps) => (
  <div
    role="group"
    aria-label={TITLE}
    className={cn(
      "flex min-w-0 shrink-0 flex-col gap-1 text-label",
      width !== undefined && "pl-6",
    )}
    style={{ width }}
  >
    <p className="flex min-h-5 flex-wrap items-center gap-x-3">
      <span className="font-medium">{TITLE}</span>
      {received !== null && received.noProjectBlocks > 0 && (
        <span className="text-ink-mute">
          {`프로젝트를 모르는 막음 ${formatCount(received.noProjectBlocks)}번은 빠져 있다`}
        </span>
      )}
    </p>
    {received ? (
      <NextList {...received} />
    ) : (
      LOADING_ROWS.map((width, index) => (
        <div key={index} className="flex h-5 items-center">
          <Skeleton width={width} />
        </div>
      ))
    )}
  </div>
);

type NextListProps = Pick<
  NonNullable<NextTurnsProps["received"]>,
  "nextCounts" | "blocks"
>;

const NextList = ({ nextCounts, blocks }: NextListProps) => {
  if (nextCounts.length === 0) {
    return (
      <p className="flex h-5 items-center text-ink-mute">
        {"value" in blocks ? "막음 없음" : NO_COUNT_WORDS[blocks.none]}
      </p>
    );
  }

  const most = Math.max(...nextCounts.map(({ blocked }) => blocked));

  return (
    <ul aria-label={TITLE}>
      {nextCounts.map(({ next, blocked }) => (
        <li key={next} className="flex h-5 items-center gap-2">
          <span className="w-24 shrink-0 whitespace-nowrap text-ink-body">
            {NEXT_WORDS[next].word}
          </span>
          <span aria-hidden className="min-w-0 flex-1">
            <span
              className="block h-2 min-w-0.5 bg-ink"
              style={{ width: `${(blocked / most) * 100}%` }}
            />
          </span>
          <span className="w-14 shrink-0 text-right font-mono text-value-small font-semibold text-ink">
            {formatCount(blocked)}
          </span>
        </li>
      ))}
    </ul>
  );
};
