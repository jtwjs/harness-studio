import type { Count } from "@/shared/api";

const LEVELS = [1, 2, 3, 4] as const;

export type ActivityLevel = "none" | "counting" | 0 | (typeof LEVELS)[number];

export const activityLevel = (count: Count, counts: Count[]): ActivityLevel => {
  if ("none" in count) return count.none === "counting" ? "counting" : "none";
  if (count.value === 0) return 0;

  const active = counts.flatMap((other) =>
    "value" in other && other.value > 0 ? [other.value] : [],
  );
  const smaller = active.filter((value) => value < count.value).length;

  return (
    LEVELS.findLast(
      (level) => smaller * LEVELS.length >= active.length * (level - 1),
    ) ?? 1
  );
};
