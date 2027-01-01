const FACTOR_PER_DELTA = 0.01;
const MAX_FACTOR = 2;

/** 휠 사건 하나가 보이는 길이를 나눌 배수다. 벌리면 1보다 크다. */
export const pinchFactor = (deltaY: number): number =>
  Math.min(
    Math.max(Math.exp(-deltaY * FACTOR_PER_DELTA), 1 / MAX_FACTOR),
    MAX_FACTOR,
  );
