import { countInSlots, type PeriodSlot, periodSlots } from "@/entities/day";
import type { PeriodResponse } from "@/shared/api";

import type { Device } from "../config/devices.ts";

/** 기록이 시작되기 전이면 `null`이다. */
export type DeviceCounts = Record<Device, number | null>;

export type PeriodBar = PeriodSlot &
  DeviceCounts & {
    /** `rule`에 든 것 가운데 작업을 모르는 것이다. */
    unknownWork: number;
  };

const timesOf = (records: { at: string }[]) => records.map(({ at }) => at);

export const periodBars = ({
  days,
  lastDay,
  works,
  base,
  unknownViolations,
  recordedFrom,
}: PeriodResponse): PeriodBar[] => {
  const slots = periodSlots(lastDay, days);
  const groups = [...works, base];
  const blocks = groups.flatMap(({ runs }) =>
    runs.flatMap((run) => timesOf(run.blocks)),
  );
  const known = groups.flatMap(({ violations }) => timesOf(violations));
  const unknown = timesOf(unknownViolations);

  const hookCounts = countInSlots(slots, blocks);
  const ruleCounts = countInSlots(slots, [...known, ...unknown]);
  const unknownCounts = countInSlots(slots, unknown);
  const isRecorded = ({ endMs }: PeriodSlot, from: string | null) =>
    from !== null && Date.parse(from) < endMs;

  return slots.map((slot, index) => ({
    ...slot,
    hook: isRecorded(slot, recordedFrom.blocks)
      ? (hookCounts[index] ?? 0)
      : null,
    rule: isRecorded(slot, recordedFrom.violations)
      ? (ruleCounts[index] ?? 0)
      : null,
    unknownWork: unknownCounts[index] ?? 0,
  }));
};

export const hasNoRecord = ({ hook, rule }: DeviceCounts): boolean =>
  hook === null && rule === null;

export const totalOf = (bars: PeriodBar[], device: Device): number | null =>
  bars.reduce<number | null>(
    (total, { [device]: count }) =>
      count === null ? total : (total ?? 0) + count,
    null,
  );
