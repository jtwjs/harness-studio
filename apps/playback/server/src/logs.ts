import type { Config } from "./config.ts";
import type { Measured } from "./contract.ts";
import { findSessionPlaces, type SessionPlaces } from "./session-places.ts";
import { type HookLog, readHookLog } from "./sources/hook-log.ts";
import { withoutRemovedHooks } from "./sources/removed-hooks.ts";
import { readRuleLog, type RuleLog } from "./sources/rule-log.ts";
import type { SessionIndex } from "./sources/session-index.ts";
import { findSessionFiles } from "./sources/session-log.ts";

type Settings = {
  config: Config;
  home: string;
  index: SessionIndex;
};

export type Logs = {
  ruleLog: RuleLog;
  hookLog: HookLog;
  /** 지운 훅의 거절이 있던 부른 번호다. */
  removedCalls: Set<string>;
  /** 세션 번호에서 본 세션 파일로 간다. */
  sessionFiles: Map<string, string>;
  /** 처음 부를 때 찾고, 그 뒤에는 그 답을 다시 쓴다. */
  findPlaces: () => Promise<SessionPlaces | null>;
};

const readLogs = async (settings: Settings): Promise<Logs> => {
  const { config } = settings;
  const [ruleLog, hookLog, sessionFiles] = await Promise.all([
    readRuleLog(config.ruleLogDir),
    readHookLog(config.hookLogDir),
    findSessionFiles(config.sessionLogDir),
  ]);

  const kept = withoutRemovedHooks({ ruleLog, hookLog });
  let places: ReturnType<Logs["findPlaces"]> | null = null;

  return {
    ...kept,
    sessionFiles,
    findPlaces: () => {
      places ??= findSessionPlaces(
        { hookLines: kept.hookLog.lines, sessionFiles },
        settings,
      );

      return places;
    },
  };
};

export const createRecordReader =
  (settings: Settings): (() => Promise<Logs>) =>
  () =>
    readLogs(settings);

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
