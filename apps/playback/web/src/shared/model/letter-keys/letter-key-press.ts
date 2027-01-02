import { areLetterKeysOn } from "./letter-keys-store.ts";

const TYPING_FIELDS = "input, textarea, select, [contenteditable]";

const isTyping = ({ target }: KeyboardEvent) =>
  target instanceof Element && target.closest(TYPING_FIELDS) !== null;

/** 다른 곳이 이미 들은 키는 `defaultPrevented`다. */
export const isLetterKeyPress = (event: KeyboardEvent): boolean =>
  areLetterKeysOn() &&
  !event.defaultPrevented &&
  !(event.ctrlKey || event.metaKey || event.altKey) &&
  !isTyping(event);
