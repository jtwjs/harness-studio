import { countInSlots, type PeriodSlot, periodSlots } from "@/entities/day";
import type { PeriodResponse, PeriodWork } from "@/shared/api";

import type { Device } from "../config/devices.ts";

/** 기록이 시작되기 전이면 `null`이다. */
export type DeviceCounts = Record<Device, number | null>;

export type DeviceBar = PeriodSlot & DeviceCounts;

export type PeriodBar = DeviceBar & {
  /** `rule`에 든 것 가운데 작업을 모르는 것이다. */
  unknownWork: number;
};

type DeviceRecords = Pick<PeriodWork, "runs" | "violations">;

const timesOf = (records: { at: string }[]) => records.map(({ at }) => at);

export const deviceBars = (
  slots: PeriodSlot[],
  records: DeviceRecords[],
  recordedFrom: PeriodResponse["recordedFrom"],
): DeviceBar[] => {
  const hookCounts = countInSlots(
    slots,
    records.flatMap(({ runs }) => runs.flatMap((run) => timesOf(run.blocks))),
  );
  const ruleCounts = countInSlots(
    slots,
    records.flatMap(({ violations }) => timesOf(violations)),
  );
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
  }));
};

export const periodBars = ({
  days,
  lastDay,
  works,
  base,
  unknownViolations,
  recordedFrom,
}: PeriodResponse): PeriodBar[] => {
  const slots = periodSlots(lastDay, days);
  const unknownCounts = countInSlots(slots, timesOf(unknownViolations));

  return deviceBars(
    slots,
    [...works, base, { runs: [], violations: unknownViolations }],
    recordedFrom,
  ).map((bar, index) => ({ ...bar, unknownWork: unknownCounts[index] ?? 0 }));
};

/** 기간 동안의 수다. */
export const countsOf = (
  { days, lastDay, recordedFrom }: PeriodResponse,
  records: DeviceRecords,
): DeviceCounts => {
  const bars = deviceBars(periodSlots(lastDay, days), [records], recordedFrom);

  return { hook: totalOf(bars, "hook"), rule: totalOf(bars, "rule") };
};

/** 막대를 쌓을 수다. 기록이 없는 칸에는 막대가 없다. */
export const stackCounts = (bars: DeviceCounts[]): Record<Device, number>[] =>
  bars.map(({ hook, rule }) => ({ hook: hook ?? 0, rule: rule ?? 0 }));

export const mostOf = (bars: DeviceCounts[]): number =>
  Math.max(0, ...stackCounts(bars).map(({ hook, rule }) => hook + rule));

export const hasNoRecord = ({ hook, rule }: DeviceCounts): boolean =>
  hook === null && rule === null;

export const totalOf = (bars: DeviceCounts[], device: Device): number | null =>
  bars.reduce<number | null>(
    (total, { [device]: count }) =>
      count === null ? total : (total ?? 0) + count,
    null,
  );
