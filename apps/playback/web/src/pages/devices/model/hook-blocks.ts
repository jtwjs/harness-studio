import type { Count, RuleRow } from "@/shared/api";

/** 모든 훅 줄의 막음을 더한다. 수를 아는 줄이 하나도 없으면 그 까닭을 준다. */
export const hookBlocks = (rows: RuleRow[]): Count => {
  const counts = rows
    .filter(({ kind }) => kind !== "rule")
    .map(({ blocked }) => blocked);
  const known = counts.flatMap((count) =>
    "value" in count ? [count.value] : [],
  );
  if (known.length === 0) {
    return counts.find((count) => "none" in count) ?? { none: "no-record" };
  }

  return { value: known.reduce((sum, value) => sum + value, 0) };
};
