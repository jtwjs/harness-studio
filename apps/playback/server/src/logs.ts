import type { Config } from "./config.ts";
import type { Measured } from "./contract.ts";
import { findProjects, type FoundProjects } from "./found-projects.ts";
import { firstBlockMsOf, firstMsOf } from "./model/rows.ts";
import { createHookLogReader, type HookLog } from "./sources/hook-log.ts";
import type { AddedProjects, ProjectList } from "./sources/project-list.ts";
import { withoutRemovedHooks } from "./sources/removed-hooks.ts";
import { createRuleLogReader, type RuleLog } from "./sources/rule-log.ts";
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

/**
 * 부른 뒤에 시작한 읽기의 값을 낸다. 도는 읽기는 부르기 앞에 쓰인 줄을 놓쳤을 수 있어 합류하지 않고,
 * 그것이 끝나기를 기다리는 요청끼리 다음 읽기 하나를 같이 쓴다.
 */
const shareNextRead = <Value>(
  read: () => Promise<Value>,
): (() => Promise<Value>) => {
  let lastSettled: Promise<unknown> = Promise.resolve();
  let next: Promise<Value> | null = null;

  const readAfterLast = async () => {
    await lastSettled;
    next = null;
    const reading = read();
    lastSettled = Promise.allSettled([reading]);

    return reading;
  };

  return () => {
    next ??= readAfterLast();

    return next;
  };
};

type AllRecords = Pick<Logs, "ruleLog" | "hookLog" | "sessionFiles">;

const createAllRecordsReader = ({
  ruleLogDir,
  hookLogDir,
  sessionLogDir,
}: Config): (() => Promise<AllRecords>) => {
  const readRuleLog = createRuleLogReader(ruleLogDir);
  const readHookLog = createHookLogReader(hookLogDir);

  return shareNextRead(async () => {
    const [ruleLog, hookLog, sessionFiles] = await Promise.all([
      readRuleLog(),
      readHookLog(),
      findSessionFiles(sessionLogDir),
    ]);

    return { ruleLog, hookLog, sessionFiles };
  });
};

const logsOfAdded = async (
  { ruleLog, hookLog, sessionFiles: allSessionFiles }: AllRecords,
  added: AddedProjects,
  settings: Settings,
): Promise<Logs | Unread> => {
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

export const createRecordReader = (
  settings: Settings,
): (() => Promise<Logs | Unread>) => {
  const readAllRecords = createAllRecordsReader(settings.config);

  return async () => {
    const records = await readAllRecords();
    /** 기록보다 먼저 읽으면, 기록을 기다리는 동안 바뀐 목록을 놓친다. */
    const added = await settings.projectList.read();

    return typeof added === "string"
      ? added
      : logsOfAdded(records, added, settings);
  };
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
