export const SHELL_VIEWS = [
  { hash: "#shell", name: "빈 내용" },
  { hash: "#shell-loading", name: "받는 동안" },
  { hash: "#shell-detail", name: "상세를 연 것" },
] as const;

export type ShellHash = (typeof SHELL_VIEWS)[number]["hash"];

export const FOLDER_SAMPLE = {
  items: [
    { name: "규칙 기록", path: "~/sample/records/rule-log" },
    { name: "훅 기록", path: "~/sample/records/hook-log" },
    { name: "세션 기록", path: "~/sample/records/sessions" },
  ],
  note: "아직 읽지 않는 종류의 줄 14 · 칸이 더 있는 훅 기록 줄 2",
};
