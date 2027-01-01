/** 끝은 들지 않는다. */
export type Range = { fromMs: number; toMs: number };

export const isIn = ({ fromMs, toMs }: Range, { atMs }: { atMs: number }) =>
  atMs >= fromMs && atMs < toMs;
