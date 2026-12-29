import type { StatusKey } from "../contract.ts";

/** 위에서부터 처음 맞는 갈래가 그 줄의 상태다. 목록의 처음 차례도 이 차례다. */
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

export const MIN_SESSIONS = {
  "again-in-session": 2,
  "again-across-sessions": 2,
} as const satisfies Partial<Record<StatusKey, number>>;
