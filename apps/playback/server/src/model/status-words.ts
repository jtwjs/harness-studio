import type { StatusKey } from "../contract.ts";

/** 위에서부터 처음 맞는 갈래가 그 줄의 상태다. 목록에서 글 규칙의 처음 차례도 이 차례다. */
export const STATUS_ORDER = [
  "harm-heavy",
  "again-in-session",
  "again-across-sessions",
  "measuring-after-fix",
  "awaiting-judgment",
  "never-hit",
  "nothing-to-see",
  "no-record",
  "watching",
] as const satisfies StatusKey[];

/** 날마다의 막은 수를 내는 날의 수다. 오늘도 든다. */
export const DAILY_DAYS = 30;

/** 세션의 마지막 행동 뒤 이 시간이 지나지 않았으면 아직 도는 중으로 본다. */
export const RUNNING_WITHIN_MS = 10 * 60_000;

export const MIN_SESSIONS = {
  "again-in-session": 2,
  "again-across-sessions": 2,
} as const satisfies Partial<Record<StatusKey, number>>;
