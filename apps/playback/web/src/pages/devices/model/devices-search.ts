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
  /** 고른 장치의 종류다. 없으면 훅이다. */
  kind: z.literal("rule").optional().catch(undefined),
  /** 고른 줄이다. 값은 `hookKeyOf`가 만든다. */
  hook: z.string().min(1).optional().catch(undefined),
  /** 펼친 장면이다. */
  scene: z.string().min(1).optional().catch(undefined),
  /** 고른 규칙의 id다. */
  rule: z.string().min(1).optional().catch(undefined),
  sort: z
    .enum(["drifted", "blocked", "ran", "againInSession", "blockedRate"])
    .optional()
    .catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
});

export type DevicesSearch = z.output<typeof searchSchema>;

/** 주소에 기간의 길이가 없을 때다. */
export const DEFAULT_DAYS: PeriodDays = 7;

/** 꼴이 틀리거나 고른 종류의 것이 아닌 값은 `undefined`로 준다. 키를 빼면 라우터가 거르지 않은 값을 그대로 쓴다. */
export const parseDevicesSearch = (
  search: Record<string, unknown>,
): DevicesSearch => {
  const { days, day, kind, hook, scene, rule, sort, dir } =
    searchSchema.parse(search);
  const shared = { days, day, kind, sort, dir };

  return kind === "rule"
    ? { ...shared, hook: undefined, scene: undefined, rule }
    : { ...shared, hook, scene, rule: undefined };
};
