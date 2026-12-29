import { useEffect, useEffectEvent } from "react";

export const useEscapeKey = (onEscape: () => void) => {
  // 위에 뜬 창이나 메뉴가 먼저 받은 Esc는 defaultPrevented다.
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape" && !event.defaultPrevented) onEscape();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    document.addEventListener("keydown", listener);

    return () => document.removeEventListener("keydown", listener);
  }, []);
};
