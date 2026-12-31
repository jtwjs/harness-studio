import type { PeriodWork } from "@/shared/api";

import type { Device } from "../config/devices.ts";

export interface DriftReason {
  device: Device;
  words: string;
}

export const driftReasons = ({
  runs,
  violations,
}: Pick<PeriodWork, "runs" | "violations">): DriftReason[] => [
  ...(runs.some(({ blocks }) => blocks.some(({ again }) => again))
    ? [{ device: "hook" as const, words: "또 막힘" }]
    : []),
  ...(violations.length > 0
    ? [{ device: "rule" as const, words: "규칙 위반" }]
    : []),
];
