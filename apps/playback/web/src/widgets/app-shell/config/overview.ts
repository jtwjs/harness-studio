/** 프로젝트를 고르지 않은 화면의 이름이다. */
export const OVERVIEW_NAMES = {
  dashboard: "대시보드",
  harness: "Harness",
} as const;

export type Overview = keyof typeof OVERVIEW_NAMES;
