import { type ActivityLevel, activityLevel } from "@/entities/day";
import type { ActivityResponse } from "@/shared/api";

export const levelsOf = (
  counted: ActivityResponse["days"],
  days: string[],
): ReadonlyMap<string, ActivityLevel> => {
  const shown = counted.filter(({ day }) => days.includes(day));
  const counts = shown.map(({ actions }) => actions);

  return new Map(
    shown.map(({ day, actions }) => [day, activityLevel(actions, counts)]),
  );
};
