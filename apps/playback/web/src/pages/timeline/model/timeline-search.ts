import { z } from "zod";

/** 주소의 `work`가 이 값이면 모든 작업을 고른 것이다. */
export const ALL_WORKS = "all";

const id = z.string().min(1).optional().catch(undefined);
const milliseconds = z.coerce.number().int().positive();

const searchSchema = z.object({
  day: z.iso.date().optional().catch(undefined),
  work: id,
  action: id,
  /** 가운데의 때를 밀리초로 센 것이다. */
  at: milliseconds.optional().catch(undefined),
  /** 보이는 길이를 밀리초로 센 것이다. */
  span: milliseconds.optional().catch(undefined),
});

export type TimelineSearch = z.output<typeof searchSchema>;

/** 꼴이 틀린 값은 `undefined`로 준다. 키를 빼면 라우터가 거르지 않은 값을 그대로 쓴다. */
export const parseTimelineSearch = (
  search: Record<string, unknown>,
): TimelineSearch => {
  const { day, work, action, at, span } = searchSchema.parse(search);

  return { day, work, action, at, span };
};
