export type ShellProject = {
  key: string;
  name: string;
  /** 옆 메뉴에 쓰는 약자다. */
  short: string;
  href: string;
};

export type ScreenTab = {
  key: string;
  name: string;
  href: string;
  isCurrent: boolean;
};
