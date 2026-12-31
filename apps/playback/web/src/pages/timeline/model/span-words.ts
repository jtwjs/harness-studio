import { formatClock, formatMoment } from "@/entities/day";

import type { TimeSpan } from "../lib/time-scale.ts";

export const clockRange = ({ startMs, endMs }: TimeSpan): string =>
  `${formatClock(startMs)} – ${formatClock(endMs)}`;

export const momentRange = ({ startMs, endMs }: TimeSpan): string =>
  `${formatMoment(startMs)} – ${formatMoment(endMs)}`;
