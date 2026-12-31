import { formatClock, formatClockSeconds } from "@/entities/day";

const MINUTE_MS = 60_000;
const SECOND_MS = 1000;

/** 초는 0이 아닐 때만 쓴다. */
export const tickClock = (atMs: number): string =>
  atMs % MINUTE_MS < SECOND_MS ? formatClock(atMs) : formatClockSeconds(atMs);
