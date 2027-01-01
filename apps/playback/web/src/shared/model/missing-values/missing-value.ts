/** 주소에 있었지만 기록에 없는 값이다. */
export type MissingValue = "project" | "work" | "action" | "hook" | "rule";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** 주소에서 뺀 값이다. 주소를 바꾼 뒤에도 알림을 남기려고 기록에 붙인다. */
    missing?: MissingValue[];
  }
}
