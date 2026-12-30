import { STAGE_TONES } from "../../config/stage-tones";
import type { BoardLink } from "../../model/board-blocks";

export const ActionLines = ({ links }: { links: BoardLink[] }) => (
  <svg
    aria-hidden
    className="pointer-events-none absolute inset-0 size-full overflow-visible"
  >
    {links.map(({ id, lane, line, arrow }) => (
      <g key={id}>
        <path d={line} fill="none" className={STAGE_TONES[lane].link} />
        {arrow && <path d={arrow} className="fill-ink-body" />}
      </g>
    ))}
  </svg>
);
