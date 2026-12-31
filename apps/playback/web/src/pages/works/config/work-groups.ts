export type WorkGroupKey = "drifted" | "blocked" | "calm";

export const GROUP_WORDS: Record<WorkGroupKey, string> = {
  drifted: "어긋난 작업",
  blocked: "막혔지만 또 막히지 않음",
  calm: "막힘 없음",
};

export const BASE_WORDS = "기준 브랜치에서 막힘";
