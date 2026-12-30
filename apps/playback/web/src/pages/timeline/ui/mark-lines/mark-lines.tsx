import type { BoardMark, BoardMarkLink } from "../../model/board-marks";

const STEM_INTO_BLOCK_Y = 3;

interface MarkLinesProps {
  marks: BoardMark[];
  links: BoardMarkLink[];
}

export const MarkLines = ({ marks, links }: MarkLinesProps) => (
  <svg
    aria-hidden
    className="pointer-events-none absolute inset-0 size-full overflow-visible fill-none"
  >
    {links.map(({ id, path, isDim }) => (
      <g key={id}>
        <path d={path} strokeWidth={9} className="stroke-surface" />
        <path
          d={path}
          strokeWidth={5}
          className={isDim ? "stroke-ink-faint" : "stroke-ink"}
        />
        <path
          d={path}
          strokeWidth={3}
          className={isDim ? "stroke-device-hook-dim" : "stroke-device-hook"}
        />
      </g>
    ))}
    {marks.map(({ id, x, y, blockTopY, isDim }) => {
      const stem = `M${x} ${y}V${blockTopY + STEM_INTO_BLOCK_Y}`;

      return (
        <g key={id}>
          <path d={stem} strokeWidth={5} className="stroke-surface" />
          <path
            d={stem}
            strokeWidth={2}
            className={isDim ? "stroke-ink-faint" : "stroke-ink"}
          />
        </g>
      );
    })}
  </svg>
);
