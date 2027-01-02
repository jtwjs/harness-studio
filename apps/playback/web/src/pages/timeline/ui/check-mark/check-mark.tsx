import { cn } from "@/shared/lib/cn";
import { Tooltip } from "@/shared/ui/tooltip";

import { CHECK_HIT_SIZE, SIDE_TEXT_X } from "../../config/mark-sizes";
import type { BoardCheck } from "../../model/board-checks";
import { CheckSign } from "../check-sign";

const TEXT_Y = 14;
const TEXT_PAD_X = 2;

interface CheckMarkProps {
  check: BoardCheck;
  onSelect: (call: string) => void;
}

export const CheckMark = ({ check, onSelect }: CheckMarkProps) => {
  const { call, words, shape, count, work, name, isDim, isSelected } = check;
  const { x, y, hit } = check;
  const centerX = x - hit.x;
  const centerY = y - hit.y;
  const sideText = count > 1 ? count : name;

  return (
    <Tooltip
      side="top"
      content={
        <>
          <p className="font-semibold text-ink">{words.title}</p>
          {words.reason !== null && <p>{words.reason}</p>}
          <p>{words.clock}</p>
          <p>{words.place}</p>
        </>
      }
    >
      <button
        type="button"
        aria-label={words.title}
        aria-current={isSelected || undefined}
        data-work={work ?? undefined}
        data-dim={isDim || undefined}
        data-keep-shape
        tabIndex={-1}
        onClick={() => onSelect(call)}
        className="group/check absolute cursor-pointer"
        style={{
          left: hit.x,
          top: hit.y,
          width: hit.endX - hit.x,
          height: hit.endY - hit.y,
          transformOrigin: `${centerX}px 50%`,
        }}
      >
        <span
          className={cn(
            "pointer-events-none absolute rounded-sm -outline-offset-2",
            isSelected
              ? "outline-2 outline-accent-ink"
              : "group-hover/check:outline-1 group-hover/check:outline-ink",
          )}
          style={{
            left: centerX - CHECK_HIT_SIZE / 2,
            top: centerY - CHECK_HIT_SIZE / 2,
          }}
        >
          <CheckSign shape={shape} />
        </span>
        {sideText !== null && (
          <span
            className="pointer-events-none absolute rounded-xs bg-surface px-0.5 text-label leading-3.5 font-semibold whitespace-nowrap text-ink dim:text-ink-mute"
            style={{
              left: centerX + SIDE_TEXT_X - TEXT_PAD_X,
              top: centerY - TEXT_Y / 2,
            }}
          >
            {sideText}
          </span>
        )}
      </button>
    </Tooltip>
  );
};
