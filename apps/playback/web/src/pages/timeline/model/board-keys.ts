import type { DayAction } from "@/shared/api";

const MOVES: Partial<Record<string, { step: -1 | 1; isBlockedOnly: boolean }>> =
  {
    ArrowLeft: { step: -1, isBlockedOnly: false },
    ArrowRight: { step: 1, isBlockedOnly: false },
    ArrowUp: { step: -1, isBlockedOnly: true },
    ArrowDown: { step: 1, isBlockedOnly: true },
  };

export const isMoveKey = (key: string): boolean => MOVES[key] !== undefined;

export type Zoom = "zoomIn" | "zoomOut";

const ZOOMS: Partial<Record<string, Zoom>> = {
  "+": "zoomIn",
  // Shift를 누르지 않은 + 자리의 글자다.
  "=": "zoomIn",
  "-": "zoomOut",
};

/** Cmd와 누른 확대 키가 아니면 `null`이다. */
export const zoomOfKey = ({
  key,
  metaKey,
  altKey,
  ctrlKey,
}: KeyboardEvent): Zoom | null =>
  metaKey && !altKey && !ctrlKey ? (ZOOMS[key] ?? null) : null;

interface MoveOptions {
  /** 하루의 답에 온 차례다. */
  actions: DayAction[];
  /** 지금 행동의 부른 번호다. */
  current: string;
}

/** 지금 행동과 같은 작업에서 다음에 갈 행동의 부른 번호다. 갈 곳이 없거나 다른 키면 `null`이다. */
export const moveBy = (
  key: string,
  { actions, current }: MoveOptions,
): string | null => {
  const move = MOVES[key];
  const index = actions.findIndex(({ call }) => call === current);
  const work = actions[index]?.work;
  if (!move || work === undefined) return null;

  const ahead =
    move.step === 1
      ? actions.slice(index + 1)
      : actions.slice(0, index).toReversed();
  const next = ahead.find(
    (action) =>
      action.work === work && (!move.isBlockedOnly || action.blocks.length > 0),
  );

  return next?.call ?? null;
};
