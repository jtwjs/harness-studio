import type { Device } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";

import { type SlotMinutes, slotMinutesOf } from "./block-bars";
import {
  ALL_COLUMNS,
  type HookColumns,
  NARROW_COLUMNS,
  NO_PROJECT_COLUMNS,
} from "./hook-columns";
import {
  LEAST_RULE_COLUMNS,
  RULE_COLUMNS,
  type RuleColumns,
} from "./rule-columns";
import type { TableColumns } from "./table-columns";

/** 7일의 날짜 글자 일곱이 서로 떨어져 서는 폭이다. */
const LEAST_PLOT_X = 280;
/** 카드와 표의 테와 안쪽 여백이다. 둘 다 `border`와 `px-4`다. */
const FRAME_X = 34;

export type HookLayout = {
  device: "hook";
  columns: HookColumns;
  slotMinutes: SlotMinutes;
};
export type RuleLayout = {
  device: "rule";
  columns: RuleColumns;
  slotMinutes: SlotMinutes;
};
export type DevicesLayout = HookLayout | RuleLayout;

interface DevicesLayoutOptions {
  device: Device;
  days: PeriodDays;
  /** 막은 프로젝트를 보일 화면이다. 자리가 좁으면 그래도 뺀다. */
  hasProjects: boolean;
}

/** `bodyX`는 카드와 표의 바깥 폭(px)이다. 재기 전이면 `null`이고 넓은 것으로 본다. */
export const devicesLayout = (
  bodyX: number | null,
  { device, days, hasProjects }: DevicesLayoutOptions,
): DevicesLayout => {
  const plotXOf = ({ leadX, tailX }: TableColumns) =>
    (bodyX ?? Infinity) - FRAME_X - leadX - tailX;
  /** `wides`는 넓은 것부터다. */
  const fit = <Columns extends TableColumns>(
    wides: Columns[],
    least: Columns,
  ) => {
    const columns =
      wides.find((wide) => plotXOf(wide) >= LEAST_PLOT_X) ?? least;

    return { columns, slotMinutes: slotMinutesOf(days, plotXOf(columns)) };
  };

  return device === "rule"
    ? { device, ...fit(RULE_COLUMNS, LEAST_RULE_COLUMNS) }
    : {
        device,
        ...fit(
          hasProjects
            ? [ALL_COLUMNS, NO_PROJECT_COLUMNS]
            : [NO_PROJECT_COLUMNS],
          NARROW_COLUMNS,
        ),
      };
};
