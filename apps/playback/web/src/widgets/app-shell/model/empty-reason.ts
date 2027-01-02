/** 메뉴에 프로젝트를 보이지 못하는 까닭이다. */
export type EmptyReason = "failed" | "none-added" | "unreadable";

/** `menuNote`는 메뉴의 프로젝트 자리에 쓴다. */
export const EMPTY_WORDS: Record<
  EmptyReason,
  { title: string; menuNote?: string }
> = {
  failed: { title: "playback" },
  "none-added": {
    title: "프로젝트 추가",
    menuNote: "추가한 프로젝트 없음",
  },
  unreadable: { title: "목록 읽지 못함", menuNote: "목록 읽지 못함" },
};
