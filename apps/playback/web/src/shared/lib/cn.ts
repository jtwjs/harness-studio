import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** `app/styles/index.css`의 `--text-*` 이름이다. 빠뜨린 이름은 글자 색으로 읽혀 사라진다. */
const TEXT_SIZES = [
  "title",
  "figure",
  "heading",
  "body",
  "label",
  "device-title",
  "value",
  "value-small",
];

const mergeClasses = extendTailwindMerge({
  extend: { theme: { text: TEXT_SIZES } },
});

export const cn = (...inputs: ClassValue[]): string =>
  mergeClasses(clsx(inputs));
