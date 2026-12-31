import { z } from "zod";

const searchSchema = z.object({
  /** 없으면 하루다. */
  days: z.coerce
    .number()
    .pipe(z.literal([1, 7, 30]))
    .optional()
    .catch(undefined),
  /** 기간의 마지막 날이다. */
  day: z.iso.date().optional().catch(undefined),
  work: z.string().min(1).optional().catch(undefined),
});

export type WorksSearch = z.output<typeof searchSchema>;

/** 꼴이 틀린 값은 `undefined`로 준다. 키를 빼면 라우터가 거르지 않은 값을 그대로 쓴다. */
export const parseWorksSearch = (
  search: Record<string, unknown>,
): WorksSearch => {
  const { days, day, work } = searchSchema.parse(search);

  return { days, day, work };
};
