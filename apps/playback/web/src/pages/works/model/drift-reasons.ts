import { DEVICE_WORDS } from "@/entities/day";
import { AGAIN_WORD } from "@/entities/rule";
import type { PeriodWork } from "@/shared/api";

import type { Device } from "../config/devices.ts";

export type DriftReason = {
  device: Device;
  words: string;
};

export const driftReasons = ({
  runs,
  violations,
}: Pick<PeriodWork, "runs" | "violations">): DriftReason[] => [
  ...(runs.some(({ blocks }) => blocks.some(({ again }) => again))
    ? [{ device: "hook" as const, words: AGAIN_WORD }]
    : []),
  ...(violations.length > 0
    ? [{ device: "rule" as const, words: DEVICE_WORDS.rule }]
    : []),
];
