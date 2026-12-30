import type { TimeScale } from "./time-scale.ts";

const MIN_WINDOW_X = 8;

const EMPTY = 0;
const DIM = 1;
const PICKED = 2;

export type MapSpan = { startX: number; endX: number; isDim: boolean };
export type MapBar = { x: number; widthX: number; isDim: boolean };

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** 1px 칸으로 세고, 고른 작업의 칸이 흐린 작업의 칸을 덮는다. */
export const layMapRow = (spans: MapSpan[], mapX: number): MapBar[] => {
  const cells = new Uint8Array(Math.max(1, Math.floor(mapX)));
  for (const { startX, endX, isDim } of spans) {
    const from = clamp(Math.floor(startX), 0, cells.length - 1);
    const to = clamp(Math.ceil(endX), from + 1, cells.length);
    for (let cell = from; cell < to; cell += 1) {
      if (cells[cell] !== PICKED) cells[cell] = isDim ? DIM : PICKED;
    }
  }

  const bars: MapBar[] = [];
  cells.forEach((paint, x) => {
    if (paint === EMPTY) return;

    const isDim = paint === DIM;
    const last = bars.at(-1);
    if (last && last.isDim === isDim && last.x + last.widthX === x) {
      last.widthX += 1;
    } else {
      bars.push({ x, widthX: 1, isDim });
    }
  });

  return bars;
};

interface MapWindowOptions {
  /** 하루를 지도의 폭에 맞춘 것이다. */
  map: TimeScale;
  floor: TimeScale;
  centerMs: number;
  /** 바닥의 폭이다. */
  viewX: number;
  /** 지도의 폭이다. */
  mapX: number;
}

export const layMapWindow = ({
  map,
  floor,
  centerMs,
  viewX,
  mapX,
}: MapWindowOptions): { x: number; widthX: number } => {
  const mapXAt = (floorX: number) =>
    clamp(map.toX(floor.toMs(floorX)), 0, mapX);
  const centerX = floor.toX(centerMs);
  const startX = mapXAt(centerX - viewX / 2);
  const endX = mapXAt(centerX + viewX / 2);
  const widthX = Math.max(MIN_WINDOW_X, endX - startX);

  return {
    x: clamp((startX + endX - widthX) / 2, 0, mapX - widthX),
    widthX,
  };
};
