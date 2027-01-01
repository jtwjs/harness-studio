import type { PeriodDays } from "@/shared/api";

import { type SlotMinutes, slotMinutesOf } from "./block-bars";
import {
  ALL_COLUMNS,
  type HookColumns,
  NARROW_COLUMNS,
  NO_PROJECT_COLUMNS,
} from "./hook-columns";

/** 7일의 날짜 글자 일곱이 서로 떨어져 서는 폭이다. */
const LEAST_PLOT_X = 280;
/** 카드와 표의 테와 안쪽 여백이다. 둘 다 `border`와 `px-4`다. */
const FRAME_X = 34;

export interface DevicesLayout {
  columns: HookColumns;
  slotMinutes: SlotMinutes;
}

interface DevicesLayoutOptions {
  days: PeriodDays;
  /** 막은 프로젝트를 보일 화면이다. 자리가 좁으면 그래도 뺀다. */
  hasProjects: boolean;
}

/** `bodyX`는 카드와 표의 바깥 폭(px)이다. 재기 전이면 `null`이고 넓은 것으로 본다. */
export const devicesLayout = (
  bodyX: number | null,
  { days, hasProjects }: DevicesLayoutOptions,
): DevicesLayout => {
  const plotXOf = ({ leadX, tailX }: HookColumns) =>
    (bodyX ?? Infinity) - FRAME_X - leadX - tailX;
  const wideColumns = hasProjects
    ? [ALL_COLUMNS, NO_PROJECT_COLUMNS]
    : [NO_PROJECT_COLUMNS];
  const columns =
    wideColumns.find((wide) => plotXOf(wide) >= LEAST_PLOT_X) ?? NARROW_COLUMNS;

  return { columns, slotMinutes: slotMinutesOf(days, plotXOf(columns)) };
};
