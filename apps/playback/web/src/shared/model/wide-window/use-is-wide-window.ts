import { useSyncExternalStore } from "react";

const wideQuery = () => {
  const width = getComputedStyle(document.documentElement)
    .getPropertyValue("--breakpoint-wide")
    .trim();

  return width === "" ? null : window.matchMedia(`(width >= ${width})`);
};

/** CSS가 없는 테스트에서는 넓은 창으로 본다. */
const getIsWide = () => wideQuery()?.matches ?? true;

const subscribe = (notify: () => void) => {
  const query = wideQuery();
  query?.addEventListener("change", notify);

  return () => query?.removeEventListener("change", notify);
};

export const useIsWideWindow = () => useSyncExternalStore(subscribe, getIsWide);
