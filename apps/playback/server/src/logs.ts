import type { Config } from "./config.ts";
import type { Measured } from "./contract.ts";
import { findProjects, type FoundProjects } from "./found-projects.ts";
import { firstBlockMsOf, firstMsOf } from "./model/rows.ts";
import { type HookLog, readHookLog } from "./sources/hook-log.ts";
import type { ProjectList } from "./sources/project-list.ts";
import { withoutRemovedHooks } from "./sources/removed-hooks.ts";
import { readRuleLog, type RuleLog } from "./sources/rule-log.ts";
import type { SessionIndex } from "./sources/session-index.ts";
import { findSessionFiles } from "./sources/session-log.ts";

type Settings = {
  config: Config;
  home: string;
  index: SessionIndex;
  projectList: ProjectList;
};

/** 앞은 세션 기록의 폴더를, 뒤는 추가한 목록 파일을 읽지 못한 것이다. */
export type Unread = "unreadable" | "projects-unreadable";
/** 줄과 세션 파일은 추가한 프로젝트의 것만 있다. 기록의 처음과 끝과 못 읽은 수는 모든 기록의 것이다. */
export type Logs = {
  ruleLog: RuleLog;
  hookLog: HookLog;
  /** 지운 훅의 거절이 있던 부른 번호다. */
  removedCalls: Set<string>;
  /** 세션 번호에서 본 세션 파일로 간다. */
  sessionFiles: Map<string, string>;
  /** 추가하지 않은 프로젝트도 있다. */
  found: FoundProjects;
  /** 모든 기록에서 막음과 판정을 남기기 시작한 때다. 한 줄도 없으면 `null`이다. */
  started: { blockMs: number | null; judgedMs: number | null };
};

const onlySessions = (
  { ruleLog, hookLog }: Pick<Logs, "ruleLog" | "hookLog">,
  sessions: ReadonlyMap<string, string>,
) => {
  const isOwn = ({ session }: { session: string | null }) =>
    session !== null && sessions.has(session);

  return {
    ruleLog: {
      ...ruleLog,
      denies: ruleLog.denies.filter(isOwn),
      judgments: ruleLog.judgments.filter(isOwn),
      loads: ruleLog.loads.filter(isOwn),
    },
    hookLog: {
      ...hookLog,
      lines: hookLog.lines.filter(isOwn),
      gateLines: hookLog.gateLines.filter(isOwn),
    },
  };
};

const readLogs = async (settings: Settings): Promise<Logs | Unread> => {
  const { config, projectList } = settings;
  const added = await projectList.read();
  if (typeof added === "string") return added;

  const [ruleLog, hookLog, allSessionFiles] = await Promise.all([
    readRuleLog(config.ruleLogDir),
    readHookLog(config.hookLogDir),
    findSessionFiles(config.sessionLogDir),
  ]);
  const all = withoutRemovedHooks({ ruleLog, hookLog });
  const found = await findProjects(
    { hookLines: all.hookLog.lines, sessionFiles: allSessionFiles },
    added,
    settings,
  );
  if (found === null) return "unreadable";

  const sessionFiles = new Map(
    found.projects.flatMap((project) =>
      project.isAdded ? [...project.sessionFiles] : [],
    ),
  );

  return {
    ...withoutRemovedHooks(onlySessions({ ruleLog, hookLog }, sessionFiles)),
    sessionFiles,
    found,
    started: {
      blockMs: firstBlockMsOf(all.ruleLog.denies, all.hookLog.lines),
      judgedMs: firstMsOf(all.ruleLog.judgments),
    },
  };
};

export const createRecordReader =
  (settings: Settings): (() => Promise<Logs | Unread>) =>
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
