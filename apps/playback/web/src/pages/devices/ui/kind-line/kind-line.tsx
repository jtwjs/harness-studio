import { DEVICE_WORDS, DeviceMark, NO_COUNT_WORDS } from "@/entities/day";
import type { Count } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { Skeleton } from "@/shared/ui/skeleton";

interface KindLineProps {
  /** 받는 중이면 `null`이다. */
  blocks: Count | null;
  /** 그래프의 왼쪽에 설 때의 폭(px)이다. 그래프 위에 쌓으면 없다. */
  width?: number;
}

export const KindLine = ({ blocks, width }: KindLineProps) => (
  <div
    className={cn(
      "flex shrink-0",
      width === undefined
        ? "flex-wrap items-center gap-x-4"
        : "flex-col items-start pr-6",
    )}
    style={{ width }}
  >
    <p className="flex h-7 items-center gap-2 text-body font-semibold text-ink">
      <DeviceMark device="hook" />
      <span>{DEVICE_WORDS.hook}</span>
      {blocks ? <BlockValue blocks={blocks} /> : <Skeleton width={28} />}
    </p>
    <p className="text-label break-keep text-ink-mute">
      게이트 막음과 규칙 위반은 아직 이 화면에서 볼 수 없다
    </p>
  </div>
);

const BlockValue = ({ blocks }: { blocks: Count }) =>
  "value" in blocks ? (
    <span className="font-mono text-value font-semibold">
      {formatCount(blocks.value)}
    </span>
  ) : (
    <span className="text-label font-normal text-ink-mute">
      {NO_COUNT_WORDS[blocks.none]}
    </span>
  );
