import type { MouseEvent } from "react";

/** 새 탭이나 새 창으로 여는 누름은 브라우저에 맡긴다. */
export const openInApp = (event: MouseEvent, open: () => void) => {
  const isForBrowser =
    event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  if (isForBrowser) return;
  event.preventDefault();
  open();
};
