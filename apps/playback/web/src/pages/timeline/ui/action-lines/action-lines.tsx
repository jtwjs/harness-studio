import { STAGE_TONES } from "../../config/stage-tones";
import type { BoardLink } from "../../model/board-blocks";

export const ActionLines = ({ links }: { links: BoardLink[] }) => (
  <svg
    aria-hidden
    className="pointer-events-none absolute inset-0 size-full overflow-visible"
  >
    {links.map(({ id, work, lane, line, arrow }) => (
      <g key={id} data-work={work} className="dim:invisible">
        <path
          d={line}
          fill="none"
          className={lane ? STAGE_TONES[lane].link : "stroke-ink-body"}
        />
        {arrow && <path d={arrow} className="fill-ink-body" />}
      </g>
    ))}
  </svg>
);
