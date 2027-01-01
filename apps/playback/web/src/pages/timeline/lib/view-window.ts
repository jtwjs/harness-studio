import {
  createTimeScale,
  MINUTE_MS,
  type TimeScale,
  type TimeSpan,
} from "./time-scale.ts";

const MIN_LENGTH_MS = MINUTE_MS;
const LENGTH_STEPS_MS = [1, 2, 5, 10, 30, 60, 120].map(
  (minutes) => minutes * MINUTE_MS,
);
/** 폭에서 되돌린 길이의 소수 오차를 같은 길이로 본다. */
const SAME_LENGTH_MS = 1;

export type TimelineView = {
  centerMs: number;
  /** 1분의 폭이다. */
  minuteX: number;
};

/** 확대해도 그 자리에 둘 때다. */
export type Hold = {
  atMs: number;
  /** 바닥의 가운데에서 잰 자리다. */
  x: number;
};

export type Viewport = {
  scaleOf: (view: TimelineView) => TimeScale;
  lengthMs: (view: TimelineView) => number;
  zoomIn: (view: TimelineView) => TimelineView;
  zoomOut: (view: TimelineView) => TimelineView;
  /** `edgeX`의 폭을 양옆에 남긴다. */
  fitDay: () => TimelineView;
  /** `sides`와 `edgeX` 가운데 넓은 폭을 양옆에 남긴다. */
  fitRange: (range: TimeSpan) => TimelineView;
  /** `dx`는 손이 오른쪽으로 옮긴 거리다. */
  panBy: (view: TimelineView, dx: number) => TimelineView;
  /** 보이는 길이를 `factor`로 나눈다. 가운데가 하루의 끝에 걸리면 붙든 때가 밀린다. */
  zoomAround: (view: TimelineView, hold: Hold, factor: number) => TimelineView;
  /** `from`의 자리에 그린 것을 `to`의 자리로 옮기는 거리다. */
  shiftX: (from: TimelineView, to: TimelineView) => number;
  /** 가장 좁게 본 단계다. 가장 넓게 본 단계는 0이다. */
  lastLevel: number;
  /** 정한 길이의 사이면 소수다. */
  levelOf: (view: TimelineView) => number;
  atLevel: (view: TimelineView, level: number) => TimelineView;
  openAt: (centerMs: number, lengthMs: number) => TimelineView;
};

export type ViewSides = { beforeX: number; afterX: number };

const NO_SIDES: ViewSides = { beforeX: 0, afterX: 0 };

interface ViewportOptions {
  spans: TimeSpan[];
  foldAfterMs: number;
  foldX: number;
  /** 바닥의 폭이다. 0보다 크다. */
  viewX: number;
  sides?: ViewSides;
  edgeX?: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const overlapMs = (one: TimeSpan, other: TimeSpan) =>
  Math.max(
    0,
    Math.min(one.endMs, other.endMs) - Math.max(one.startMs, other.startMs),
  );

export const createViewport = ({
  spans,
  foldAfterMs,
  foldX,
  viewX,
  sides = NO_SIDES,
  edgeX = 0,
}: ViewportOptions): Viewport => {
  const scaleOf = ({ minuteX }: Pick<TimelineView, "minuteX">) =>
    createTimeScale({ spans, foldAfterMs, foldX, minuteX });
  const lengthMs = ({ minuteX }: TimelineView) => (viewX / minuteX) * MINUTE_MS;
  const minuteXOf = (length: number) => (viewX * MINUTE_MS) / length;

  // 틈의 때와 하루의 처음과 끝은 1분의 폭에 따라 바뀌지 않는다.
  const day = scaleOf({ minuteX: viewX });

  const fittingMinuteX = (range: TimeSpan, roomX: number) => {
    const folds = day.folds.map((fold) => ({
      insideMs: overlapMs(fold, range),
      wholeMs: fold.endMs - fold.startMs,
    }));
    const foldCount = folds.reduce(
      (count, { insideMs, wholeMs }) => count + insideMs / wholeMs,
      0,
    );
    const openMs = folds.reduce(
      (rest, { insideMs }) => rest - insideMs,
      range.endMs - range.startMs,
    );

    const cappedMsX = roomX / (openMs + foldCount * foldAfterMs);
    const msX =
      cappedMsX * foldAfterMs <= foldX
        ? cappedMsX
        : (roomX - foldCount * foldX) / openMs;

    return Math.min(msX * MINUTE_MS, minuteXOf(MIN_LENGTH_MS));
  };

  const fit = (range: TimeSpan, { beforeX, afterX }: ViewSides) => {
    const minuteX = fittingMinuteX(
      range,
      Math.max(viewX / 2, viewX - beforeX - afterX),
    );
    const { toX, toMs } = scaleOf({ minuteX });

    return {
      centerMs: toMs(
        (toX(range.startMs) - beforeX + toX(range.endMs) + afterX) / 2,
      ),
      minuteX,
    };
  };

  const rangeSides = {
    beforeX: Math.max(sides.beforeX, edgeX),
    afterX: Math.max(sides.afterX, edgeX),
  };
  const dayView = fit(day, { beforeX: edgeX, afterX: edgeX });
  const dayLengthMs = lengthMs(dayView);
  const longestMs = lengthMs(fit(day, rangeSides));
  const stepsMs = [
    ...LENGTH_STEPS_MS.filter((step) => step < dayLengthMs),
    dayLengthMs,
  ];

  const withLength = (view: TimelineView, length: number | undefined) =>
    length === undefined ? view : { ...view, minuteX: minuteXOf(length) };
  const lastLevel = stepsMs.length - 1;
  const stepOf = (length: number) => {
    const below = stepsMs.findLastIndex(
      (step) => step <= length + SAME_LENGTH_MS,
    );
    const lowMs = stepsMs[below];
    const highMs = stepsMs[below + 1];
    if (lowMs === undefined) return 0;
    if (highMs === undefined || length <= lowMs + SAME_LENGTH_MS) return below;

    return below + Math.log(length / lowMs) / Math.log(highMs / lowMs);
  };
  const clampCenter = (centerMs: number) =>
    clamp(centerMs, day.startMs, day.endMs);

  return {
    scaleOf,
    lengthMs,
    zoomIn: (view) =>
      withLength(
        view,
        stepsMs.findLast((step) => step < lengthMs(view) - SAME_LENGTH_MS),
      ),
    zoomOut: (view) =>
      withLength(
        view,
        stepsMs.find((step) => step > lengthMs(view) + SAME_LENGTH_MS),
      ),
    fitDay: () => dayView,
    fitRange: (range) => fit(range, rangeSides),
    panBy: (view, dx) => {
      const { toX, toMs } = scaleOf(view);

      return {
        ...view,
        centerMs: clampCenter(toMs(toX(view.centerMs) - dx)),
      };
    },
    zoomAround: (view, { atMs, x }, factor) => {
      const length = lengthMs(view);
      const minuteX = minuteXOf(
        clamp(length / factor, MIN_LENGTH_MS, Math.max(dayLengthMs, length)),
      );
      const { toX, toMs } = scaleOf({ minuteX });

      return { centerMs: clampCenter(toMs(toX(atMs) - x)), minuteX };
    },
    shiftX: (from, to) => {
      const { toX } = scaleOf(from);

      return toX(from.centerMs) - toX(to.centerMs);
    },
    lastLevel,
    levelOf: (view) => lastLevel - stepOf(lengthMs(view)),
    atLevel: (view, level) => withLength(view, stepsMs[lastLevel - level]),
    openAt: (centerMs, length) => ({
      centerMs: clampCenter(centerMs),
      minuteX: minuteXOf(clamp(length, MIN_LENGTH_MS, longestMs)),
    }),
  };
};
