import type { SortColumn, SortOrder } from "@/entities/rule";

import type { DevicesSearch } from "./devices-search";

type CountColumn = {
  key: Exclude<SortColumn, "drifted">;
  word: string;
  width: string;
};

/** 실제 훅의 이름은 스무 글자까지 있다. */
export const NAME_WIDTH = "w-40 wide:w-48";
export const DRIFTED_WIDTH = "w-18 wide:w-20";

/** 그래프 앞의 폭이고 위의 두 칸을 더한 것이다. 위 카드의 그래프도 이 폭으로 표의 그래프와 시작을 맞춘다. */
export const WIDE_LEAD_WIDTH = "wide:w-68";
export const LEAD_WIDTH = `w-58 ${WIDE_LEAD_WIDTH}`;

const BLOCKED_COLUMN: CountColumn = {
  key: "blocked",
  word: "막음",
  width: "w-26",
};

export const RAN_COLUMN: CountColumn = {
  key: "ran",
  word: "돈 횟수",
  width: "w-18",
};

const COUNT_COLUMNS: CountColumn[] = [
  BLOCKED_COLUMN,
  RAN_COLUMN,
  { key: "againInSession", word: "세션 안 거듭", width: "w-22" },
  { key: "blockedRate", word: "막은 비율", width: "w-18" },
];

export const countColumns = (isNarrow: boolean): CountColumn[] =>
  isNarrow ? [BLOCKED_COLUMN] : COUNT_COLUMNS;

/** 그래프 뒤의 칸을 모두 더한 폭이다. 위 카드의 그래프도 이 폭으로 표의 그래프와 끝을 맞춘다. */
export const tailWidth = ({
  isNarrow,
  hasProjects,
}: {
  isNarrow: boolean;
  hasProjects: boolean;
}): string => {
  if (isNarrow) return "w-26";

  return hasProjects ? "w-128" : "w-84";
};

/** 막은 프로젝트는 하네스에서 훅을 고르지 않았을 때만 보인다. */
export const hasProjectColumn = (
  project: string | null,
  { hook }: Pick<DevicesSearch, "hook">,
): boolean => project === null && hook === undefined;

export const hookOrder = ({
  sort = "drifted",
  dir = "desc",
}: Pick<DevicesSearch, "sort" | "dir">): SortOrder => ({
  column: sort,
  direction: dir,
});

/** 처음 누른 열은 많은 것부터다. */
export const nextOrder = (
  { column, direction }: SortOrder,
  pressed: SortColumn,
): SortOrder => ({
  column: pressed,
  direction: column === pressed && direction === "desc" ? "asc" : "desc",
});
