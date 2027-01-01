export type RowStep = -1 | 1;

const ROW_KEYS: Record<string, RowStep | undefined> = {
  ArrowUp: -1,
  ArrowDown: 1,
};

/** 줄을 옮기는 키가 아니면 `undefined`다. */
export const rowStepOf = (key: string): RowStep | undefined => ROW_KEYS[key];

export const hookRowId = (hook: string): string => `hook-row ${hook}`;

export const focusedHook = (hooks: string[]): string | undefined =>
  hooks.find((hook) => hookRowId(hook) === document.activeElement?.id);

interface HookRowMoverOptions {
  /** 지금 보이는 줄이고 화면의 차례다. */
  hooks: string[];
  selectedHook: string | undefined;
  onHookPick: (hook: string) => void;
}

/** 상세가 열려 있으면 옮긴 줄의 상세를 연다. 떠날 줄이 없으면 다음 줄은 첫 줄이다. */
export const hookRowMover =
  ({ hooks, selectedHook, onHookPick }: HookRowMoverOptions) =>
  (from: string | undefined, step: RowStep) => {
    const next = hooks[hooks.findIndex((hook) => hook === from) + step];
    if (next === undefined) return;

    document.getElementById(hookRowId(next))?.focus();
    if (selectedHook !== undefined) onHookPick(next);
  };
