import { useEffect } from "react";

import { zoomOfKey } from "./board-keys.ts";

/** 이 훅을 부른 화면이 떠 있는 동안 페이지 전체에서 브라우저의 핀치와 Cmd와 + −를 막는다. */
export const useBrowserZoomBlock = () => {
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) event.preventDefault();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (zoomOfKey(event)) event.preventDefault();
    };
    // 브라우저는 문서에 건 휠을 막을 수 없는 꼴로 잇는 것이 기본이고, 핀치는 첫 휠을 놓치면 그 뒤를 막을 수 없다.
    document.addEventListener("wheel", onWheel, { passive: false });
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("wheel", onWheel);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);
};
