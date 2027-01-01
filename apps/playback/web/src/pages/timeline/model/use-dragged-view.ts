import { useState } from "react";

import type { TimelineView } from "../lib/view-window.ts";
import type { TimelineSearch } from "./timeline-search.ts";

type Address = Pick<TimelineSearch, "at" | "span">;

/** 주소보다 먼저 그릴 범위다. 주소의 때나 길이가 바뀌면 버리고 주소를 따른다. */
export const useDraggedView = ({ at, span }: Address) => {
  const [dragged, setDragged] = useState<{
    view: TimelineView;
    from: Address;
  } | null>(null);
  const isStale =
    dragged !== null && (dragged.from.at !== at || dragged.from.span !== span);
  if (isStale) setDragged(null);

  return {
    /** 끌거나 확대하지 않았으면 `null`이다. */
    draggedView: isStale ? null : (dragged?.view ?? null),
    dragTo: (view: TimelineView) => setDragged({ view, from: { at, span } }),
  };
};
