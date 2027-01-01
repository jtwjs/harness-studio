import { cn } from "@/shared/lib/cn";
import { Tooltip } from "@/shared/ui/tooltip";

import {
  MARK_PAIR_GAP_X,
  SIDE_TEXT_RAISE_Y,
  SIDE_TEXT_X,
} from "../../config/mark-sizes";
import type { BoardMark } from "../../model/board-marks";

const HIT = 24;
const CENTER = HIT / 2;
const RADIUS = 6.5;
const HALO = 2;
const EDGE = "stroke-ink dim:stroke-ink-faint";
const TEXT_Y = 14;
const TEXT_PAD_X = 2;

interface BlockMarkProps {
  mark: BoardMark;
  onSelect: (call: string) => void;
}

export const BlockMark = ({ mark, onSelect }: BlockMarkProps) => {
  const { call, words, clock, count, work, side, isPaired, isSelected } = mark;
  const { x, y } = mark;
  const width = isPaired ? HIT + MARK_PAIR_GAP_X : HIT;
  const centers = isPaired ? [CENTER, CENTER + MARK_PAIR_GAP_X] : [CENTER];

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
        data-work={work ?? undefined}
        data-dim={mark.isDim || undefined}
        data-keep-shape
        tabIndex={-1}
        onClick={() => onSelect(call)}
        className={cn(
          "absolute h-6 cursor-pointer rounded-full -outline-offset-2",
          isSelected
            ? "outline-2 outline-accent-ink"
            : "hover:outline-1 hover:outline-ink",
        )}
        style={{
          left: x - CENTER,
          top: y - CENTER,
          width,
          transformOrigin: `${CENTER}px 50%`,
        }}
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
                className={EDGE}
              />
              <path
                d={`M${CENTER} ${CENTER}h${MARK_PAIR_GAP_X}`}
                strokeWidth={3}
                className="stroke-device-hook dim:stroke-device-hook-dim"
              />
            </>
          )}
          {centers.map((center) => (
            <circle
              key={center}
              cx={center}
              cy={CENTER}
              r={RADIUS}
              className={cn(EDGE, "fill-device-hook dim:fill-device-hook-dim")}
            />
          ))}
        </svg>
        {count > 1 && (
          <span className="absolute top-1 left-full rounded-xs bg-surface px-0.5 text-label font-semibold text-ink dim:text-ink-mute">
            {count}
          </span>
        )}
        {side && (
          <span
            className={cn(
              "pointer-events-none absolute rounded-xs bg-surface px-0.5 leading-3.5 whitespace-nowrap text-ink dim:invisible",
              side.isHook
                ? "font-mono text-value-small font-medium"
                : "text-label font-semibold",
            )}
            style={{
              left: CENTER + SIDE_TEXT_X - TEXT_PAD_X,
              top:
                CENTER - TEXT_Y / 2 - (side.isRaised ? SIDE_TEXT_RAISE_Y : 0),
            }}
          >
            {side.text}
          </span>
        )}
      </button>
    </Tooltip>
  );
};
