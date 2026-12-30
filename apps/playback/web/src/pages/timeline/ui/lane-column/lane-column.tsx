import { STAGE_WORDS } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/skeleton";

import { STAGE_TONES } from "../../config/stage-tones";
import type { LanePlace } from "../../lib/lane-stack";
import { type LaneCounts, STAGE_LANES } from "../../model/stage-lanes";

interface LaneColumnProps {
  instruction: LanePlace;
  /** `STAGE_LANES`의 차례다. */
  lanes: LanePlace[];
  /** 셀 것이 없는 날이면 `null`이다. */
  counts: LaneCounts | null;
  isLoading?: boolean;
}

export const LaneColumn = ({
  instruction,
  lanes,
  counts,
  isLoading = false,
}: LaneColumnProps) => (
  <ul className="w-28 shrink-0 border-r border-line wide:w-38">
    <li className={LANE} style={{ height: instruction.heightY }}>
      <div className={LANE_HEAD}>
        <FlagIcon />
        <LaneName>지시</LaneName>
        {counts && <LaneCount>{`${counts.instructions}번`}</LaneCount>}
        {isLoading && <Skeleton width={28} />}
      </div>
    </li>
    {STAGE_LANES.map((lane, index) => {
      const count = counts?.stages[lane];

      return (
        <li
          key={lane}
          className={cn(LANE, "border-t border-line")}
          style={{ height: lanes[index]?.heightY }}
        >
          <div className={LANE_HEAD}>
            <span
              className={cn(
                "size-2.5 shrink-0 rounded-xs border",
                count === null
                  ? "border-base-none bg-base-none"
                  : STAGE_TONES[lane].dot,
              )}
            />
            <LaneName isMuted={count === null}>{STAGE_WORDS[lane]}</LaneName>
            {count && (
              <LaneCount>{`행동 ${withCommas(count.actions)}`}</LaneCount>
            )}
            {count && <DeviceLine {...count} />}
            {count === null && (
              <span className="basis-full pl-4.5 text-label whitespace-nowrap text-ink-mute">
                단계 기록 없음
              </span>
            )}
            {isLoading && <Skeleton width={28} />}
          </div>
        </li>
      );
    })}
  </ul>
);

const LANE = "flex items-center px-3 wide:pl-4";
const LANE_HEAD = "sticky inset-y-2 flex w-full flex-wrap items-center gap-x-2";

const withCommas = (count: number) => count.toLocaleString("ko-KR");

const LaneName = ({
  isMuted = false,
  children,
}: {
  isMuted?: boolean;
  children: string;
}) => (
  <span
    className={cn(
      "flex-1 text-heading whitespace-nowrap",
      isMuted ? "font-normal text-ink-mute" : "text-ink",
    )}
  >
    {children}
  </span>
);

const LaneCount = ({ children }: { children: string }) => (
  <span className="basis-full pl-4.5 text-label whitespace-nowrap text-ink-body wide:basis-auto wide:pl-0 wide:text-ink-mute">
    {children}
  </span>
);

const DeviceLine = ({
  blocks,
  violations,
}: {
  blocks: number;
  violations: number;
}) =>
  blocks + violations > 0 && (
    <span className="flex basis-full flex-col pl-4.5 text-label whitespace-nowrap text-ink-body wide:block">
      {blocks > 0 && <span>{`막힘 ${withCommas(blocks)}`}</span>}
      {blocks > 0 && violations > 0 && (
        <span className="hidden wide:inline"> · </span>
      )}
      {violations > 0 && <span>{`위반 ${withCommas(violations)}`}</span>}
    </span>
  );

const FlagIcon = () => (
  <svg aria-hidden width={10} height={12} className="shrink-0 fill-ink">
    <path d="M0 0H10L7.5 3L10 6H1.5V12H0Z" />
  </svg>
);
