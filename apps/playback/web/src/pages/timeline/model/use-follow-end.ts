import { useEffect, useEffectEvent, useState } from "react";

import { followEnd, isShown } from "./follow-end.ts";
import { type BoardFrame, visibleSpan } from "./board-frame.ts";

export type FollowedWork = {
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
  starts: number[];
  hasSelected: boolean;
};

interface FollowEndOptions {
  work: FollowedWork;
  /** 바닥의 폭을 재기 전이면 `null`이다. */
  frame: BoardFrame | null;
  isMoving: boolean;
  onFollow: (lastMs: number) => void;
}

/** `newCount`는 따라가지 않아 아직 못 본 행동의 수다. */
export const useFollowEnd = ({
  work: { workKey, starts, hasSelected },
  frame,
  isMoving,
  onFollow,
}: FollowEndOptions) => {
  const lastMs = Math.max(...starts);
  const [seen, setSeen] = useState({ workKey, lastMs });

  const view = frame && visibleSpan(frame);
  const isOtherWork = seen.workKey !== workKey;
  const isNewShown =
    view !== null && lastMs !== seen.lastMs && isShown(lastMs, view);
  if (isOtherWork || isNewShown) setSeen({ workKey, lastMs });

  const { follows, newCount } = view
    ? followEnd({ starts, seenMs: seen.lastMs, view, hasSelected })
    : { follows: false, newCount: 0 };
  const canFollow = follows && !isMoving && !isOtherWork;

  const follow = useEffectEvent(() => onFollow(lastMs));

  useEffect(() => {
    if (canFollow) follow();
  }, [canFollow, lastMs]);

  return { lastMs, newCount };
};
