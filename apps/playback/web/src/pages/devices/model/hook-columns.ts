import type { SortColumn, SortOrder } from "@/entities/rule";

import type { DevicesSearch } from "./devices-search";

type CountColumn = {
  key: Exclude<SortColumn, "drifted">;
  word: string;
  /** 칸의 폭(px)이다. */
  width: number;
};

/** 훅 표의 칸과 그 폭(px)이다. */
export interface HookColumns {
  /** 카드를 세로로 쌓고, 표는 그래프 뒤에 막음만 둔다. */
  isNarrow: boolean;
  nameX: number;
  driftedX: number;
  /** 막은 프로젝트의 폭이다. 그 칸이 없으면 `null`이다. */
  projectX: number | null;
  counts: CountColumn[];
  /** 그래프 앞의 폭이다. 위 카드의 그래프도 이 폭으로 표의 그래프와 시작을 맞춘다. */
  leadX: number;
  /** 그래프 뒤의 폭이다. 위 카드의 그래프도 이 폭으로 표의 그래프와 끝을 맞춘다. */
  tailX: number;
}

const BLOCKED_COLUMN: CountColumn = {
  key: "blocked",
  word: "막음",
  width: 104,
};

export const RAN_COLUMN: CountColumn = {
  key: "ran",
  word: "돈 횟수",
  width: 72,
};

const withSums = (
  columns: Omit<HookColumns, "leadX" | "tailX">,
): HookColumns => ({
  ...columns,
  leadX: columns.nameX + columns.driftedX,
  tailX: columns.counts.reduce(
    (sum, { width }) => sum + width,
    columns.projectX ?? 0,
  ),
});

/** 실제 훅의 이름은 스무 글자까지 있다. */
const WIDE_COLUMNS = {
  isNarrow: false,
  nameX: 192,
  driftedX: 80,
  counts: [
    BLOCKED_COLUMN,
    RAN_COLUMN,
    { key: "againInSession", word: "세션 안 거듭", width: 88 },
    { key: "blockedRate", word: "막은 비율", width: 72 },
  ],
} satisfies Partial<HookColumns>;

export const ALL_COLUMNS = withSums({ ...WIDE_COLUMNS, projectX: 176 });

export const NO_PROJECT_COLUMNS = withSums({ ...WIDE_COLUMNS, projectX: null });

export const NARROW_COLUMNS = withSums({
  isNarrow: true,
  nameX: 160,
  driftedX: 72,
  projectX: null,
  counts: [BLOCKED_COLUMN],
});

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
