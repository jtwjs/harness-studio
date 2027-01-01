import type { RuleSort } from "./devices-search";
import { DRIFTED_BRANCHES } from "./rule-words";
import { type CountColumn, type TableColumns, withSums } from "./table-columns";

export type RuleCountKey = Exclude<RuleSort, "drifted">;
export type RuleColumns = TableColumns<RuleCountKey>;

/** 줄의 높이(px)다. */
export const RULE_ROW_Y = 32;

const VIOLATED: CountColumn<"violated"> = {
  key: "violated",
  word: "위반",
  width: 56,
};
const KEPT: CountColumn<"kept"> = { key: "kept", word: "지킴", width: 56 };
const NOT_APPLICABLE: CountColumn<"notApplicable"> = {
  key: "notApplicable",
  word: "해당 없음",
  width: 72,
};
const VIOLATION_RATE: CountColumn<"violationRate"> = {
  key: "violationRate",
  word: "위반 비율",
  width: 72,
};

const ROOMY_COLUMNS = {
  isNarrow: false,
  nameX: 248,
  driftedWord: DRIFTED_BRANCHES,
  driftedX: 84,
  textColumn: null,
} satisfies Partial<RuleColumns>;

/** 칸이 많은 것부터다. 셋째부터는 그래프 뒤가 좁아 위 카드의 수가 못 선다. */
export const RULE_COLUMNS: RuleColumns[] = [
  withSums({
    ...ROOMY_COLUMNS,
    textColumn: { word: "규칙이 있는 파일", width: 184 },
    counts: [VIOLATED, KEPT, NOT_APPLICABLE, VIOLATION_RATE],
  }),
  withSums({
    ...ROOMY_COLUMNS,
    counts: [VIOLATED, KEPT, NOT_APPLICABLE, VIOLATION_RATE],
  }),
  withSums({
    ...ROOMY_COLUMNS,
    isNarrow: true,
    counts: [VIOLATED, KEPT, VIOLATION_RATE],
  }),
  withSums({
    ...ROOMY_COLUMNS,
    isNarrow: true,
    counts: [VIOLATED, VIOLATION_RATE],
  }),
];

export const LEAST_RULE_COLUMNS: RuleColumns = withSums({
  ...ROOMY_COLUMNS,
  isNarrow: true,
  nameX: 192,
  counts: [VIOLATED],
});
