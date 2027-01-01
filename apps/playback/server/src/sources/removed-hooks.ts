import type { HookLog } from "./hook-log.ts";
import type { Deny, RuleLog } from "./rule-log.ts";

const REMOVED_HOOKS = ["whole-read"];

type Logs = { ruleLog: RuleLog; hookLog: HookLog };

export const isRemovedHook = (hook: string) => REMOVED_HOOKS.includes(hook);

const isRemovedDeny = ({ hook, rule }: Deny) =>
  hook === null
    ? REMOVED_HOOKS.some((name) => rule === name || rule.startsWith(`${name}/`))
    : isRemovedHook(hook);

export const withoutRemovedHooks = ({
  ruleLog,
  hookLog,
}: Logs): Logs & {
  /** 뺀 거절의 부른 번호다. */
  removedCalls: Set<string>;
} => ({
  ruleLog: {
    ...ruleLog,
    denies: ruleLog.denies.filter((deny) => !isRemovedDeny(deny)),
  },
  hookLog: {
    ...hookLog,
    lines: hookLog.lines.filter(({ hook }) => !isRemovedHook(hook)),
  },
  removedCalls: new Set(
    ruleLog.denies.filter(isRemovedDeny).flatMap(({ call }) => call ?? []),
  ),
});

/** 부른 번호가 없는 막힌 결과의 글에만 쓴다. */
export const isRemovedBlock = (text: string) =>
  REMOVED_HOOKS.some((name) => text.startsWith(`[${name}] 막음:`));
