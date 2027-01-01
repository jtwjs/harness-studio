import type { Count, Ratio, RuleRow } from "@/shared/api";

const countValue = (count: Count | null) =>
  count !== null && "value" in count ? count.value : null;

const partValue = (ratio: Ratio | null) =>
  ratio !== null && "part" in ratio ? ratio.part : null;

const ratioValue = (ratio: Ratio | null) =>
  ratio !== null && "whole" in ratio && ratio.whole > 0
    ? ratio.part / ratio.whole
    : null;

const judgedValue = (
  judgments: RuleRow["judgments"],
  key: "violated" | "kept" | "notApplicable",
) => (judgments !== null && "violated" in judgments ? judgments[key] : null);

const VALUE_OF = {
  drifted: ({ drifted }) => partValue(drifted),
  blocked: ({ blocked }) => countValue(blocked),
  ran: ({ ran }) => countValue(ran),
  againInSession: ({ againInSession }) => countValue(againInSession),
  blockedRate: ({ blockedRate }) => ratioValue(blockedRate),
  violated: ({ judgments }) => judgedValue(judgments, "violated"),
  kept: ({ judgments }) => judgedValue(judgments, "kept"),
  notApplicable: ({ judgments }) => judgedValue(judgments, "notApplicable"),
  violationRate: ({ violationRate }) => ratioValue(violationRate),
} satisfies Record<string, (row: RuleRow) => number | null>;

export type SortColumn = keyof typeof VALUE_OF;
export type SortOrder = { column: SortColumn; direction: "asc" | "desc" };

/** 값이 없는 줄은 어느 차례든 뒤이고, 값이 같으면 받은 차례다. */
export const sortRows = (
  rows: RuleRow[],
  { column, direction }: SortOrder,
): RuleRow[] => {
  const valueOf = VALUE_OF[column];
  const sign = direction === "asc" ? 1 : -1;

  return rows.toSorted((a, b) => {
    const left = valueOf(a);
    const right = valueOf(b);
    if (left === null || right === null) {
      return Number(left === null) - Number(right === null);
    }

    return (left - right) * sign;
  });
};
