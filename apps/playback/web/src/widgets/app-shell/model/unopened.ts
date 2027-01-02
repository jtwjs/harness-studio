import type { ProjectOpening } from "./project-opening";

/** 연 프로젝트가 없을 때 껍데기에 보일 것이다. */
export type Unopened = {
  reason: "failed" | "none-added" | "unreadable" | "not-added" | "opening";
  /** 머리에 쓰는 화면의 이름이다. 아직 받지 못했으면 `null`이다. */
  title: string | null;
  /** 메뉴의 프로젝트 자리에 쓴다. */
  menuNote?: string;
};

export const LIST_FAILED: Unopened = { reason: "failed", title: "playback" };

export const LIST_UNREADABLE: Unopened = {
  reason: "unreadable",
  title: "목록 읽지 못함",
  menuNote: "목록 읽지 못함",
};

/** 까닭을 아직 모르거나 다른 프로젝트로 보낼 때는 `null`이다. */
export const unopenedOf = (
  opening: ProjectOpening,
  hasAdded: boolean,
): Unopened | null => {
  const menuNote = hasAdded ? undefined : "추가한 프로젝트 없음";

  switch (opening.state) {
    case "opening":
      return { reason: "opening", title: null };
    case "not-added":
      return { reason: "not-added", title: opening.project.name, menuNote };
    case "none-added":
      return { reason: "none-added", title: "프로젝트 추가", menuNote };
    case "find-failed":
      return LIST_FAILED;
    case "opened":
    case "no-match":
    case "finding":
      return null;
  }
};
