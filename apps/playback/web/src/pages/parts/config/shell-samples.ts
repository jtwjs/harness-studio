export const SHELL_VIEWS = [
  { hash: "#shell", name: "빈 내용" },
  { hash: "#shell-loading", name: "받는 동안" },
  { hash: "#shell-detail", name: "상세를 연 것" },
] as const;

export type ShellHash = (typeof SHELL_VIEWS)[number]["hash"];

export const PROJECT_SAMPLES = [
  {
    key: "sample-shop",
    name: "sample-shop",
    short: "SS",
    hasRecords: true,
    href: "/parts",
  },
  {
    key: "sample-notes",
    name: "sample-notes",
    short: "SN",
    hasRecords: true,
    href: "/parts",
  },
  {
    key: "sample-empty",
    name: "sample-empty",
    short: "SE",
    hasRecords: false,
    href: "/parts",
  },
];

export const TAB_SAMPLES = [
  {
    key: "timeline" as const,
    name: "타임라인",
    href: "/parts",
    isCurrent: true,
  },
];

export const FOLDER_SAMPLE = {
  items: [
    { name: "규칙 기록", path: "~/sample/records/rule-log" },
    { name: "훅 기록", path: "~/sample/records/hook-log" },
    { name: "세션 기록", path: "~/sample/records/sessions" },
  ],
  unread: [
    {
      name: "게이트 기록",
      setting: "SAMPLE_GATE_LOG_DIR",
      path: null,
      reason: "값이 비어 있다",
      todo: "환경 변수에 기록이 쌓이는 폴더의 경로를 넣고 서버를 다시 켠다.",
    },
  ],
  note: "아직 읽지 않는 종류의 줄 14 · 칸이 더 있는 훅 기록 줄 2",
};
