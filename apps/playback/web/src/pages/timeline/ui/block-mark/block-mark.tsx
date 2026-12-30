import { cn } from "@/shared/lib/cn";
import { Tooltip } from "@/shared/ui/tooltip";

import { type BoardMark, MARK_PAIR_GAP_X } from "../../model/board-marks";

const HIT = 24;
const CENTER = HIT / 2;
const RADIUS = 6.5;
const HALO = 2;

interface BlockMarkProps {
  mark: BoardMark;
  onSelect: (call: string) => void;
}

export const BlockMark = ({ mark, onSelect }: BlockMarkProps) => {
  const { call, words, clock, count, isPaired, isDim, isSelected, x, y } = mark;
  const width = isPaired ? HIT + MARK_PAIR_GAP_X : HIT;
  const centers = isPaired ? [CENTER, CENTER + MARK_PAIR_GAP_X] : [CENTER];
  const edge = isDim ? "stroke-ink-faint" : "stroke-ink";

  return (
    <Tooltip
      side="top"
      content={
        <>
          <p className="font-semibold text-ink">{words}</p>
          <p>{clock}</p>
        </>
      }
    >
      <button
        type="button"
        aria-label={words}
        aria-current={isSelected || undefined}
        tabIndex={mark.isVisible ? undefined : -1}
        onClick={() => onSelect(call)}
        className={cn(
          "absolute h-6 cursor-pointer rounded-full -outline-offset-2 focus-visible:-outline-offset-2",
          isSelected
            ? "outline-2 outline-accent-ink"
            : "hover:outline-1 hover:outline-ink",
        )}
        style={{ left: x - CENTER, top: y - CENTER, width }}
      >
        <svg aria-hidden width={width} height={HIT} className="block">
          {centers.map((center) => (
            <circle
              key={center}
              cx={center}
              cy={CENTER}
              r={RADIUS + HALO}
              className="fill-surface"
            />
          ))}
          {isPaired && (
            <>
              <path
                d={`M${CENTER} ${CENTER}h${MARK_PAIR_GAP_X}`}
                strokeWidth={5}
                className={edge}
              />
              <path
                d={`M${CENTER} ${CENTER}h${MARK_PAIR_GAP_X}`}
                strokeWidth={3}
                className={
                  isDim ? "stroke-device-hook-dim" : "stroke-device-hook"
                }
              />
            </>
          )}
          {centers.map((center) => (
            <circle
              key={center}
              cx={center}
              cy={CENTER}
              r={RADIUS}
              className={cn(
                edge,
                isDim ? "fill-device-hook-dim" : "fill-device-hook",
              )}
            />
          ))}
        </svg>
        {count > 1 && (
          <span
            className={cn(
              "absolute top-1 left-full rounded-xs bg-surface px-0.5 text-label font-semibold",
              isDim ? "text-ink-mute" : "text-ink",
            )}
          >
            {count}
          </span>
        )}
      </button>
    </Tooltip>
  );
};
