import type { ActivityResponse, Count } from "@/shared/api";
import { DEVICE_WORDS, NO_COUNT_WORDS } from "../config/day-words.ts";

const countWord = (count: Count): string =>
  "none" in count ? NO_COUNT_WORDS[count.none] : String(count.value);

const countsWords = (actions: Count, blocks: Count): string[] => {
  if ("none" in actions && "none" in blocks && actions.none === blocks.none) {
    return [countWord(actions)];
  }

  return [
    `행동 ${countWord(actions)}`,
    `${DEVICE_WORDS.hook} ${countWord(blocks)}`,
  ];
};

export const activityWords = ({
  day,
  actions,
  blocks,
}: ActivityResponse["days"][number]): string =>
  [day.slice(5), ...countsWords(actions, blocks)].join(" · ");
