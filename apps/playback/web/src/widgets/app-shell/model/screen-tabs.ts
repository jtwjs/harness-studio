import type { ScreenTab } from "./shell-link";

const SCREENS = [
  { key: "timeline", name: "타임라인" },
  { key: "works", name: "작업" },
] as const;

type ScreenKey = (typeof SCREENS)[number]["key"];

export const screenTabs = (
  current: ScreenKey,
  hrefs: Record<ScreenKey, string>,
): ScreenTab[] =>
  SCREENS.map(({ key, name }) => ({
    key,
    name,
    href: hrefs[key],
    isCurrent: key === current,
  }));
