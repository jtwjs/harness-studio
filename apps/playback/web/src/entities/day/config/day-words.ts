import type { DayAction, NoCountKey, StageSource } from "@/shared/api";

export const STAGE_WORDS = {
  design: "설계",
  plan: "계획",
  implement: "구현",
  review: "리뷰",
  retro: "회고",
  "wrap-up": "마무리",
  unknown: "단계 모름",
  outside: "단계 밖",
} as const satisfies Record<DayAction["stage"], string>;

/** `null`인 출처는 화면에 따로 쓰지 않는다. */
export const STAGE_SOURCE_WORDS = {
  delegated: null,
  record: "훅 기록에 적힌 단계",
  carried: "앞 행동에서 이은 단계",
  none: null,
} as const satisfies Record<StageSource, string | null>;

export const NO_COUNT_WORDS = {
  "no-record": "기록 없음",
  counting: "집계 중",
  unreadable: "수신 실패",
} as const satisfies Record<NoCountKey, string>;

export const DEVICE_WORDS = {
  hook: "훅 막음",
  rule: "규칙 위반",
} as const;

export type Device = keyof typeof DEVICE_WORDS;

export const UNKNOWN_WORK_WORD = "작업을 모르는 위반";

export const TOOL_WORDS = {
  edit: "고치기",
  command: "명령",
  read: "읽기",
  agent: "에이전트",
} as const;
