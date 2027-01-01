import type { DevicesSearch, HookSort } from "./devices-search";
import { type CountColumn, type TableColumns, withSums } from "./table-columns";

export type HookCountKey = Exclude<HookSort, "drifted">;
export type HookColumns = TableColumns<HookCountKey>;

/** 줄의 높이(px)다. */
export const HOOK_ROW_Y = 48;

const BLOCKED_COLUMN: CountColumn<"blocked"> = {
  key: "blocked",
  word: "막음",
  width: 104,
};

export const RAN_COLUMN: CountColumn<"ran"> = {
  key: "ran",
  word: "돈 횟수",
  width: 72,
};

const DRIFTED_WORKS = "어긋난 작업";

/** 실제 훅의 이름은 스무 글자까지 있다. */
const WIDE_COLUMNS = {
  isNarrow: false,
  nameX: 192,
  driftedWord: DRIFTED_WORKS,
  driftedX: 80,
  counts: [
    BLOCKED_COLUMN,
    RAN_COLUMN,
    { key: "againInSession", word: "세션 안 거듭", width: 88 },
    { key: "blockedRate", word: "막은 비율", width: 72 },
  ],
} satisfies Partial<HookColumns>;

export const ALL_COLUMNS: HookColumns = withSums({
  ...WIDE_COLUMNS,
  textColumn: { word: "막은 프로젝트", width: 176 },
});

export const NO_PROJECT_COLUMNS: HookColumns = withSums({
  ...WIDE_COLUMNS,
  textColumn: null,
});

/** 표는 그래프 뒤에 막음만 둔다. */
export const NARROW_COLUMNS: HookColumns = withSums({
  isNarrow: true,
  nameX: 160,
  driftedWord: DRIFTED_WORKS,
  driftedX: 72,
  textColumn: null,
  counts: [BLOCKED_COLUMN],
});

/** 막은 프로젝트는 하네스에서 훅을 고르지 않았을 때만 보인다. */
export const hasProjectColumn = (
  project: string | null,
  { hook }: Pick<DevicesSearch, "hook">,
): boolean => project === null && hook === undefined;
