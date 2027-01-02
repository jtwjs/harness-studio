export type ShellProject = {
  key: string;
  name: string;
  /** 옆 메뉴에 쓰는 약자다. */
  short: string;
  /** 이름이 같은 프로젝트가 또 있을 때만 준다. */
  parentFolder?: string;
  hasRecords: boolean;
  href: string;
};

export type ScreenKey = "timeline" | "works" | "devices";

export type ScreenTab = {
  key: ScreenKey;
  name: string;
  href: string;
  isCurrent: boolean;
};
