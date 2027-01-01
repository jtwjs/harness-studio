import type { BoardLink } from "./board-blocks.ts";
import type { StageLane } from "./stage-lanes.ts";

export type LinkBundle = {
  id: string;
  work: string;
  /** 지시에서 떠난 선의 묶음이면 `null`이다. */
  lane: StageLane | null;
  line: string;
  /** 묶음에 화살촉이 하나도 없으면 `null`이다. */
  arrow: string | null;
};

const bundleId = ({ work, lane }: BoardLink) => `${lane ?? ""} ${work}`;

export const bundleLinks = (links: BoardLink[]): LinkBundle[] =>
  [...Map.groupBy(links, bundleId)].flatMap(([id, bundled]) => {
    const [first] = bundled;
    if (!first) return [];

    return [
      {
        id,
        work: first.work,
        lane: first.lane,
        line: bundled.map(({ line }) => line).join(""),
        arrow: bundled.map(({ arrow }) => arrow ?? "").join("") || null,
      },
    ];
  });
