import { useEffect, useEffectEvent } from "react";
import { isLetterKeyPress } from "./letter-key-press.ts";

/** radix-ui의 창이다. 좁은 창에서 목록을 덮은 상세도 대화 상자지만 `data-state`가 없어 걸리지 않는다. */
const OPEN_DIALOG = '[role="dialog"][data-state="open"]';

const isHeard = (event: KeyboardEvent) =>
  isLetterKeyPress(event) && document.querySelector(OPEN_DIALOG) === null;

/** 열쇠는 자판의 자리(`code`)다. 한글 자판에서는 글자(`key`)가 달라진다. */
export const useLetterKeys = (
  actions: Record<string, ((event: KeyboardEvent) => void) | undefined>,
) => {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const act = actions[event.code];
    if (!act || !isHeard(event)) return;

    event.preventDefault();
    act(event);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    document.addEventListener("keydown", listener);

    return () => document.removeEventListener("keydown", listener);
  }, []);
};
