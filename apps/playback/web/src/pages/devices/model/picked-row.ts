import type { RuleRow } from "@/shared/api";

import type { DevicesSearch } from "./devices-search";
import { hookKeyOf } from "./hook-key";

export type PickedSearch = Pick<DevicesSearch, "hook" | "rule">;

/** 주소에는 고른 종류의 줄 하나만 있다. */
export const pickedRow = ({ hook, rule }: PickedSearch): string | undefined =>
  hook ?? rule;

/** 고른 줄이 없거나 받은 목록에 없으면 `undefined`다. */
export const findPickedRow = (
  rows: RuleRow[],
  { hook, rule }: PickedSearch,
): RuleRow | undefined => {
  if (hook !== undefined) return rows.find((row) => hookKeyOf(row) === hook);

  return rows.find(({ kind, id }) => kind === "rule" && id === rule);
};
