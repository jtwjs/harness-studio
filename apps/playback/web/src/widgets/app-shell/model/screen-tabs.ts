import type { PeriodDays } from "@/shared/api";

import type { ScreenKey, ScreenTab } from "./shell-link";

const SCREENS = [
  { key: "timeline", name: "타임라인" },
  { key: "works", name: "작업" },
  { key: "devices", name: "장치" },
] as const satisfies { key: ScreenKey; name: string }[];

const SCREEN_PATHS = {
  timeline: "/p/$project/timeline",
  works: "/p/$project/works",
  devices: "/p/$project/devices",
} as const satisfies Record<ScreenKey, string>;

interface ScreenLinkOptions {
  project: string;
  screen: ScreenKey;
  search?: {
    days?: PeriodDays;
    /** 기간의 마지막 날이다. */
    day?: string;
  };
}

/** 라우터에 넘기는 값이다. */
export const screenLink = ({
  project,
  screen,
  search = {},
}: ScreenLinkOptions) => ({
  to: SCREEN_PATHS[screen],
  params: { project },
  search,
});

export const dashboardLink = (search: ScreenLinkOptions["search"] = {}) => ({
  to: "/" as const,
  search,
});

export const harnessLink = (search: ScreenLinkOptions["search"] = {}) => ({
  to: "/devices" as const,
  search,
});

export const screenTabs = (
  current: ScreenKey,
  hrefOf: (screen: ScreenKey) => string,
): ScreenTab[] =>
  SCREENS.map(({ key, name }) => ({
    key,
    name,
    href: hrefOf(key),
    isCurrent: key === current,
  }));

/** Harness에는 [장치]만 있다. */
export const harnessTabs = (href: string): ScreenTab[] => [
  { key: "devices", name: "장치", href, isCurrent: true },
];
