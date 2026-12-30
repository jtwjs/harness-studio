import type {
  AfterKey,
  NextKey,
  NoCountKey,
  ReasonKey,
  RowKind,
  StatusKey,
} from "@/shared/api";
import type { StatusKind } from "@/shared/ui/status-mark";

type MarkedWord = { word: string; mark: StatusKind };
type ReasonWords = { short: string; withCount: (count: string) => string };

export const STATUS_WORDS = {
  "harm-heavy": { word: "방해 다수", mark: "blocked" },
  "again-in-session": { word: "세션 내 재발", mark: "blocked" },
  "again-across-sessions": { word: "세션 간 재발", mark: "blocked" },
  "measuring-after-fix": { word: "수정 후 측정 중", mark: "running" },
  "awaiting-judgment": { word: "판정 대기", mark: "estimate" },
  "never-hit": { word: "차단 없음", mark: "passed" },
  "nothing-to-see": { word: "검사 대상 없음", mark: "neutral" },
  "no-record": { word: "기록 없음", mark: "none" },
  watching: { word: "관찰 중", mark: "neutral" },
} as const satisfies Record<StatusKey, MarkedWord>;

export const NEXT_WORDS = {
  "blocked-again": { word: "또 차단", mark: "blocked" },
  "blocked-other": { word: "다른 규칙 차단", mark: "blocked" },
  success: { word: "성공", mark: "passed" },
  failure: { word: "실패", mark: "neutral" },
  "user-interrupted": { word: "사용자 개입", mark: "neutral" },
  none: { word: "행동 없음", mark: "neutral" },
  running: { word: "진행 중", mark: "running" },
  "no-record": { word: "기록 없음", mark: null },
} as const satisfies Record<NextKey, MarkedWord | { word: string; mark: null }>;

export const AFTER_WORDS = {
  fixed: "수정 후 통과",
  detour: "우회",
  "still-blocked": "최종 차단",
  unknown: "미상",
} as const satisfies Record<AfterKey, string>;

export const NO_COUNT_WORDS = {
  "no-record": "기록 없음",
  counting: "집계 중",
  unreadable: "수신 실패",
} as const satisfies Record<NoCountKey, string>;

const sameWords = (short: string): ReasonWords => ({
  short,
  withCount: () => short,
});

const HOOK_REASONS = {
  "harm-heavy": sameWords("방해 판정이 도움 판정보다 많다"),
  "again-in-session": {
    short: "한 세션 안에서 다시 막았다",
    withCount: (count) => `세션 ${count}개에서 다시 막았다`,
  },
  "again-across-sessions": {
    short: "세션 여럿에서 막았다",
    withCount: (count) => `세션 ${count}개에서 막았다`,
  },
  "measuring-after-fix": sameWords("고친 뒤의 기록을 모으는 중이다"),
  "awaiting-judgment": sameWords("막았고 판정이 아직 없다"),
  "never-hit": {
    short: "읽은 기록에 차단이 없다",
    withCount: (count) => `읽은 기록에서 ${count}번 돌았고 차단은 0회다`,
  },
  "nothing-to-see": sameWords("건너뛴 기록만 있다. 검사할 대상이 없었다"),
  "no-record": sameWords("훅이 돈 기록이 없다"),
  "watching-errors-only": {
    short: "오류이거나 결과를 모르는 기록만 있다",
    withCount: (count) => `오류이거나 결과를 모르는 기록만 ${count}번 있다`,
  },
  "watching-loaded-only": {
    short: "읽힌 기록만 있고 판정이 없다",
    withCount: (count) => `읽힌 기록만 ${count}번 있고 판정이 없다`,
  },
  "watching-unknown-only": {
    short: "판정이 모두 해당 없음이나 모름이다",
    withCount: (count) => `판정 ${count}번이 모두 해당 없음이나 모름이다`,
  },
  "watching-other": sameWords("상태를 정할 기록이 더 필요하다"),
} satisfies Record<ReasonKey, ReasonWords>;

/** 「훅 미상」 줄에는 까닭이 없다. */
export const REASON_WORDS = {
  hook: HOOK_REASONS,
  rule: {
    ...HOOK_REASONS,
    "never-hit": {
      short: "읽은 기록에 차단이 없다",
      withCount: (count) => `지킴 판정이 ${count}번이고 어김은 0번이다`,
    },
    "no-record": sameWords("판정한 기록도 읽힌 기록도 없다"),
    "watching-other": sameWords(
      "어김 판정이 있고, 상태를 정할 기록이 더 필요하다",
    ),
  },
} satisfies Record<
  Exclude<RowKind, "hook-unknown">,
  Record<ReasonKey, ReasonWords>
>;
