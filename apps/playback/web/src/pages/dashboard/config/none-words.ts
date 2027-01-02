import { NO_COUNT_WORDS } from "@/entities/day";

/** 수의 자리에 0 대신 쓰는 까닭이다. */
export const NONE_WORDS = {
  "no-record": NO_COUNT_WORDS["no-record"],
  counting: NO_COUNT_WORDS.counting,
  unreadable: "못 읽음",
  "no-harness": "하네스 없음",
} as const;

export const UNREAD_RULES = "규칙 기록을 읽지 못했어요";
export const UNREAD_RULE_FILES = "규칙 파일을 읽지 못했어요";
