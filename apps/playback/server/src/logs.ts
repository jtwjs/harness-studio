import type { Config } from "./config.ts";
import type { Measured } from "./contract.ts";
import { type HookLog, readHookLog } from "./sources/hook-log.ts";
import { withoutRemovedHooks } from "./sources/removed-hooks.ts";
import { readRuleLog, type RuleLog } from "./sources/rule-log.ts";
import { findSessionFiles } from "./sources/session-log.ts";

export type Logs = {
  ruleLog: RuleLog;
  hookLog: HookLog;
  /** 지운 훅의 거절이 있던 부른 번호다. */
  removedCalls: Set<string>;
  /** 세션 번호에서 본 세션 파일로 간다. */
  sessionFiles: Map<string, string>;
};

export const readLogs = async (config: Config): Promise<Logs> => {
  const [ruleLog, hookLog, sessionFiles] = await Promise.all([
    readRuleLog(config.ruleLogDir),
    readHookLog(config.hookLogDir),
    findSessionFiles(config.sessionLogDir),
  ]);

  return { ...withoutRemovedHooks({ ruleLog, hookLog }), sessionFiles };
};

export const measuredOf = (
  { ruleLog, hookLog }: Pick<Logs, "ruleLog" | "hookLog">,
  now: Date,
): Measured => {
  const byTime = (times: (string | null)[]) =>
    times
      .flatMap((time) => time ?? [])
      .sort((a, b) => Date.parse(a) - Date.parse(b));

  return {
    from: byTime([ruleLog.first, hookLog.first])[0] ?? null,
    to: byTime([ruleLog.last, hookLog.last]).at(-1) ?? null,
    readAt: now.toISOString(),
  };
};
