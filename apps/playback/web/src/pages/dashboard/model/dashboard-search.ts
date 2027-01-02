import { z } from "zod";

import type { PeriodDays } from "@/shared/api";

const searchSchema = z.object({
  days: z.coerce
    .number()
    .pipe(z.literal([1, 7, 30]))
    .optional()
    .catch(undefined),
  /** 기간의 마지막 날이다. */
  day: z.iso.date().optional().catch(undefined),
});

export type DashboardSearch = z.output<typeof searchSchema>;

/** 주소에 기간의 길이가 없을 때다. */
export const DEFAULT_DAYS: PeriodDays = 7;

/** 꼴이 틀린 값은 `undefined`로 준다. 키를 빼면 라우터가 거르지 않은 값을 그대로 쓴다. */
export const parseDashboardSearch = (
  search: Record<string, unknown>,
): DashboardSearch => {
  const { days, day } = searchSchema.parse(search);

  return { days, day };
};
