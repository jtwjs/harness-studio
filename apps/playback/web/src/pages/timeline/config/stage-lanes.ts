import type { DayAction } from "@/shared/api";

export const STAGE_LANES = [
  "design",
  "plan",
  "implement",
  "review",
  "retro",
  "wrap-up",
  "unknown",
] as const satisfies DayAction["stage"][];
