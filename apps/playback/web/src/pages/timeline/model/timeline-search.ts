import { z } from "zod";

import { ALL_WORKS } from "../config/timeline.ts";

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

/** 모든 작업을 골랐거나 주소에 작업이 없으면 `null`이다. */
export const addressWork = ({ work }: TimelineSearch): string | null =>
  work === undefined || work === ALL_WORKS ? null : work;
