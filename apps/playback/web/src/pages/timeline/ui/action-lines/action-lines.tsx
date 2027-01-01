import { cn } from "@/shared/lib/cn";

import { STAGE_TONES } from "../../config/stage-tones";
import type { BoardLink } from "../../model/board-blocks";
import { bundleLinks } from "../../model/link-bundles";

export const ActionLines = ({ links }: { links: BoardLink[] }) => {
  const bundles = bundleLinks(links);

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      {bundles.map(({ id, work, lane, line }) => (
        <path
          key={id}
          d={line}
          data-work={work}
          fill="none"
          className={cn(
            "dim:invisible",
            lane ? STAGE_TONES[lane].link : "stroke-ink-body",
          )}
        />
      ))}
      {bundles.map(
        ({ id, work, arrow }) =>
          arrow && (
            <path
              key={id}
              d={arrow}
              data-work={work}
              className="fill-ink-body dim:invisible"
            />
          ),
      )}
    </svg>
  );
};
