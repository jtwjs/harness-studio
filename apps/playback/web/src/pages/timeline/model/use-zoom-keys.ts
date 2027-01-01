import { useEffect, useEffectEvent } from "react";

import { type Zoom, zoomOfKey } from "./board-keys.ts";

/** 초점이 어디에 있든 확대 키를 듣는다. 브라우저의 확대는 `useBrowserZoomBlock`이 막는다. */
export const useZoomKeys = (onZoom: (zoom: Zoom) => void) => {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const zoom = zoomOfKey(event);
    if (zoom) onZoom(zoom);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    document.addEventListener("keydown", listener);

    return () => document.removeEventListener("keydown", listener);
  }, []);
};
