import type { DayResponse } from "@/shared/api";

export type FirstView = { work: string; call: string; centerMs: number };

export const firstView = ({
  works,
  actions,
}: Pick<DayResponse, "works" | "actions">): FirstView | null => {
  const drifted = new Set(
    works.filter((work) => work.drifted).map(({ key }) => key),
  );
  const blocked = actions.filter(
    ({ work, blocks }) => drifted.has(work) && blocks.length > 0,
  );
  const opened =
    blocked.findLast(({ blocks }) => blocks.some(({ again }) => again)) ??
    blocked.at(-1) ??
    actions.at(-1);

  return opened
    ? {
        work: opened.work,
        call: opened.call,
        centerMs: Date.parse(opened.startedAt),
      }
    : null;
};
