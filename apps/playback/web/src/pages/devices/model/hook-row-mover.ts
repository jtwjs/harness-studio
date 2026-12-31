export type RowStep = -1 | 1;

const ROW_KEYS: Record<string, RowStep | undefined> = {
  ArrowUp: -1,
  ArrowDown: 1,
};

/** 줄을 옮기는 키가 아니면 `undefined`다. */
export const rowStepOf = (key: string): RowStep | undefined => ROW_KEYS[key];

export const hookRowId = (hook: string): string => `hook-row ${hook}`;

interface HookRowMoverOptions {
  /** 지금 보이는 줄이고 화면의 차례다. */
  hooks: string[];
  selectedHook: string | undefined;
  onHookPick: (hook: string) => void;
}

/** 상세가 열려 있으면 옮긴 줄의 상세를 연다. */
export const hookRowMover =
  ({ hooks, selectedHook, onHookPick }: HookRowMoverOptions) =>
  (from: string, step: RowStep) => {
    const next = hooks[hooks.indexOf(from) + step];
    if (next === undefined) return;

    document.getElementById(hookRowId(next))?.focus();
    if (selectedHook !== undefined) onHookPick(next);
  };
