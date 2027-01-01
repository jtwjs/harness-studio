import { NO_COUNT_WORDS } from "@/entities/day";
import type { Count, RuleRow } from "@/shared/api";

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

export const noNextWords = (blocks: Count): string =>
  "value" in blocks ? "막음 없음" : NO_COUNT_WORDS[blocks.none];
