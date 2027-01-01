import type { RuleRow } from "@/shared/api";

import type { DevicesSearch } from "./devices-search";
import { hookKeyOf } from "./hook-key";

type PickedSearch = Pick<DevicesSearch, "hook" | "rule">;

/** 주소에는 고른 종류의 줄 하나만 있다. */
export const pickedRow = ({ hook, rule }: PickedSearch): string | undefined =>
  hook ?? rule;

/** 고른 줄이 없으면 찾을 것도 없어 참이다. */
export const hasPickedRow = (
  rows: RuleRow[],
  { hook, rule }: PickedSearch,
): boolean =>
  (hook === undefined || rows.some((row) => hookKeyOf(row) === hook)) &&
  (rule === undefined ||
    rows.some(({ kind, id }) => kind === "rule" && id === rule));
