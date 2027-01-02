/** 연 프로젝트가 없을 때 껍데기에 보일 것이다. */
export type Unopened = {
  reason: "failed" | "none-added" | "unreadable" | "not-added";
  /** 머리에 쓰는 화면의 이름이다. */
  title: string;
  /** 메뉴의 프로젝트 자리에 쓴다. */
  menuNote?: string;
};

export const LIST_FAILED: Unopened = { reason: "failed", title: "playback" };

export const NONE_ADDED: Unopened = {
  reason: "none-added",
  title: "프로젝트 추가",
  menuNote: "추가한 프로젝트 없음",
};

export const LIST_UNREADABLE: Unopened = {
  reason: "unreadable",
  title: "목록 읽지 못함",
  menuNote: "목록 읽지 못함",
};
