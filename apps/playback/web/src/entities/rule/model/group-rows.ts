import type { RuleRow, StatusKey } from "@/shared/api";

type RuleGroup = { status: StatusKey; rows: RuleRow[]; folded: RuleRow[] };

const isUnviolatedRule = ({ kind, judgments }: RuleRow) =>
  kind === "rule" &&
  !(judgments !== null && "violated" in judgments && judgments.violated > 0);

/** 묶음의 차례와 묶음 안의 차례는 서버가 준 차례다. 서버는 상태마다 차단이 많은 줄부터 준다. */
export const groupRows = (
  rows: RuleRow[],
): { groups: RuleGroup[]; unknownHook: RuleRow | null } => {
  const byStatus = Map.groupBy(rows, ({ status }) => status);

  return {
    groups: [...byStatus].flatMap(([status, same]) =>
      status === null
        ? []
        : {
            status,
            rows: same.filter((row) => !isUnviolatedRule(row)),
            folded: same.filter(isUnviolatedRule),
          },
    ),
    unknownHook: rows.find(({ kind }) => kind === "hook-unknown") ?? null,
  };
};
