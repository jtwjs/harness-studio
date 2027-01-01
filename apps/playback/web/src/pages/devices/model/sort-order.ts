import type { SortColumn, SortOrder } from "@/entities/rule";

import type { DevicesSearch } from "./devices-search";

export const shownOrder = ({
  sort = "drifted",
  dir = "desc",
}: Pick<DevicesSearch, "sort" | "dir">): SortOrder => ({
  column: sort,
  direction: dir,
});

export const nextOrder = (
  { column, direction }: SortOrder,
  pressed: SortColumn,
): SortOrder => ({
  column: pressed,
  direction: column === pressed && direction === "desc" ? "asc" : "desc",
});
