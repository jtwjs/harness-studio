import type { Count, Ratio, RuleRow } from "@/shared/api";

type SortColumn =
  | "status"
  | "name"
  | "kind"
  | "blocked"
  | "blockedRate"
  | "againInSession"
  | "sessions";
type SortOrder = {
  column: SortColumn;
  direction: "ascending" | "descending";
};
type SortValue = number | string | null;

const countValue = (count: Count) => ("value" in count ? count.value : null);

const ratioValue = (ratio: Ratio | null) =>
  ratio !== null && "whole" in ratio && ratio.whole > 0
    ? ratio.part / ratio.whole
    : null;

const VALUE_OF = {
  name: ({ id }) => id,
  kind: ({ kind }) => kind,
  blocked: ({ blocked }) => countValue(blocked),
  blockedRate: ({ blockedRate }) => ratioValue(blockedRate),
  againInSession: ({ againInSession }) => countValue(againInSession),
  sessions: ({ sessions }) => countValue(sessions),
} satisfies Record<Exclude<SortColumn, "status">, (row: RuleRow) => SortValue>;

const createValueOf = (rows: RuleRow[], column: SortColumn) => {
  if (column !== "status") return VALUE_OF[column];

  const received = [...new Set(rows.map(({ status }) => status))];

  return ({ status }: RuleRow) => received.indexOf(status);
};

const compare = (a: SortValue, b: SortValue, sign: 1 | -1) => {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;

  return a < b ? -sign : sign;
};

/** 값이 없는 줄은 방향과 상관없이 뒤에, 「훅 모름」은 맨 뒤에 놓는다. */
export const sortRows = (
  rows: RuleRow[],
  { column, direction }: SortOrder,
): RuleRow[] => {
  const valueOf = createValueOf(rows, column);
  const sign = direction === "ascending" ? 1 : -1;

  return rows.toSorted(
    (a, b) =>
      Number(a.kind === "hook-unknown") - Number(b.kind === "hook-unknown") ||
      compare(valueOf(a), valueOf(b), sign),
  );
};
