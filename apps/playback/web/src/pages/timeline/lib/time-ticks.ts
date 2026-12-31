import { MINUTE_MS, type TimeScale } from "./time-scale.ts";

const HOUR_MS = 60 * MINUTE_MS;
const TICK_GAP_X = 80;
/** 접은 틈의 이름표가 가운데에서 다른 글자와 떨어져야 하는 폭이다. */
export const FOLD_LABEL_X = 64;

/** 굵은 때는 `boldMs`마다 하나다. */
const TICK_STEPS = [
  { stepMs: 10_000, boldMs: MINUTE_MS },
  { stepMs: 30_000, boldMs: MINUTE_MS },
  { stepMs: MINUTE_MS, boldMs: 5 * MINUTE_MS },
  { stepMs: 2 * MINUTE_MS, boldMs: 10 * MINUTE_MS },
  { stepMs: 5 * MINUTE_MS, boldMs: 30 * MINUTE_MS },
  { stepMs: 10 * MINUTE_MS, boldMs: HOUR_MS },
  { stepMs: 30 * MINUTE_MS, boldMs: HOUR_MS },
  { stepMs: HOUR_MS, boldMs: HOUR_MS },
];
const WIDEST_STEP = { stepMs: 2 * HOUR_MS, boldMs: 2 * HOUR_MS };

export type TimeTick = { atMs: number; x: number; isBold: boolean };

interface TickRange {
  scale: TimeScale;
  /** 1분의 폭이다. */
  minuteX: number;
  fromX: number;
  toX: number;
  /** 이웃한 두 때의 가장 좁은 사이다. */
  gapX?: number;
  /** 이웃한 두 때는 이보다 짧게 떨어지지 않는다. */
  minStepMs?: number;
  /** 접은 틈의 가운데에서 이보다 가까우면 두지 않는다. */
  foldGapX?: number;
}

/** `x`는 눈금자의 자리다. 접은 틈의 안과 그 이름표 곁에는 두지 않는다. */
export const placeTicks = ({
  scale,
  minuteX,
  fromX,
  toX,
  gapX = TICK_GAP_X,
  minStepMs = 0,
  foldGapX = FOLD_LABEL_X,
}: TickRange): TimeTick[] => {
  const { stepMs, boldMs } =
    TICK_STEPS.find(
      (step) =>
        step.stepMs >= minStepMs && (step.stepMs / MINUTE_MS) * minuteX >= gapX,
    ) ?? WIDEST_STEP;
  const fromMs = scale.toMs(fromX);
  const zoneMs = new Date(fromMs).getTimezoneOffset() * MINUTE_MS;
  const firstStep = Math.ceil((fromMs - zoneMs) / stepMs);
  const lastStep = Math.floor((scale.toMs(toX) - zoneMs) / stepMs);
  const foldXs = scale.folds.map(
    ({ startX, endMs }) => (startX + scale.toX(endMs)) / 2,
  );
  const ticks: TimeTick[] = [];

  for (let step = firstStep; step <= lastStep; step += 1) {
    const localMs = step * stepMs;
    const atMs = localMs + zoneMs;
    const x = scale.toX(atMs);
    const isNearFold = foldXs.some((foldX) => Math.abs(foldX - x) < foldGapX);
    const last = ticks.at(-1);
    if (isNearFold || (last && x - last.x < gapX)) continue;

    ticks.push({ atMs, x, isBold: localMs % boldMs === 0 });
  }

  return ticks;
};
