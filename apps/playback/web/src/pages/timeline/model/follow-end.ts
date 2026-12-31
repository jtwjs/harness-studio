import type { TimeSpan } from "../lib/time-scale.ts";

interface FollowEndOptions {
  /** 고른 작업의 행동이 시작한 때들이다. */
  starts: number[];
  /** 앞에 본 마지막 행동의 때다. */
  seenMs: number;
  /** 보이는 처음과 끝이다. */
  view: TimeSpan;
  /** 네모를 골랐거나 처음 연 범위 그대로라, 화면을 저절로 옮기지 않는다. */
  isHeld: boolean;
}

export const isShown = (atMs: number, { startMs, endMs }: TimeSpan): boolean =>
  atMs >= startMs && atMs <= endMs;

/** 새 행동을 따라 끝으로 옮길지와, 옮기지 않을 때 알릴 새 행동의 수다. */
export const followEnd = ({
  starts,
  seenMs,
  view,
  isHeld,
}: FollowEndOptions): { follows: boolean; newCount: number } => {
  const newStarts = starts.filter((startMs) => startMs > seenMs);
  if (newStarts.length === 0 || isShown(Math.max(...newStarts), view)) {
    return { follows: false, newCount: 0 };
  }

  const follows = isShown(seenMs, view) && !isHeld;

  return { follows, newCount: follows ? 0 : newStarts.length };
};
