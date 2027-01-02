import { readdir, stat } from "node:fs/promises";
import { basename } from "node:path";
import { type Config, foldersInside, isMissing } from "./config.ts";
import { readBlockedResults } from "./blocked-results.ts";
import type {
  ActivityResponse,
  ApiErrorKey,
  DayResponse,
  PeriodDays,
  PeriodResponse,
  ProjectRow,
  SessionPlacesResponse,
  WorkStagesResponse,
} from "./contract.ts";
import type { Logs } from "./logs.ts";
import { buildActivity } from "./model/activity.ts";
import { type HookBlockRecord, withLinkedCalls } from "./model/blocks.ts";
import { buildDay } from "./model/day.ts";
import { dayKey } from "./model/hook-rows.ts";
import { buildPeriod } from "./model/period-works.ts";
import { nameProjects, placeSessions } from "./model/projects.ts";
import {
  blockersIn,
  dayRangeOf,
  gatherCalls,
  periodRangeOf,
  type RangeRecords,
  readLinkedRange,
} from "./model/range-records.ts";
import type { Range } from "./model/range.ts";
import { buildWorkStages } from "./model/work-stages.ts";
import {
  findOwnAndParentBranches,
  findRelatedBranches,
  placeWorks,
  readWorkKey,
} from "./model/works.ts";
import { readBaseBranches } from "./sources/base-branch.ts";
import { mapInBatches } from "./sources/file-memory.ts";
import type { HookLine } from "./sources/hook-log.ts";
import { findMainClone } from "./sources/main-clone.ts";
import type { Touched } from "./sources/record-watch.ts";
import type { Judgment } from "./sources/rule-log.ts";
import { findStartFolder, type SessionIndex } from "./sources/session-index.ts";
import {
  findSubagentFiles,
  readDelegatingCall,
} from "./sources/session-log.ts";
import { readWorkLog } from "./sources/work-log.ts";

type Settings = {
  config: Config;
  home: string;
  now: () => Date;
  index: SessionIndex;
};

type SessionFile = {
  session: string;
  path: string;
  /** 맡긴 에이전트의 파일이다. */
  helpers: string[];
  /** 본 파일과 맡긴 에이전트의 파일을 고친 때 가운데 가장 늦은 것이다. 이 뒤에 한 행동은 없다. */
  changedMs: number;
};
type Project = {
  clone: string;
  row: Omit<ProjectRow, "lastDay">;
  /** 고친 때가 늦은 것부터다. */
  files: SessionFile[];
};
type AgentSource = Pick<Agent, "session" | "agent" | "delegated"> & {
  path: string;
};

type Agent = Parameters<typeof buildDay>[0]["files"][number];

type ScopeError = Extract<ApiErrorKey, "not-found" | "unreadable">;
export type PlacedRanges = {
  /** 고르지 않은 프로젝트의 세션도 안다. 모르는 세션이면 `null`이다. */
  projectOf: (session: string | null) => string | null;
  /** 고른 프로젝트마다 하나이고 프로젝트 이름의 차례다. */
  ranges: {
    project: string;
    /** 본 클론의 경로다. 답에 싣지 않는다. */
    clone: string;
    /** 이 프로젝트의 판정이고 범위 밖의 것도 든다. */
    judgments: Judgment[];
    read: ReturnType<typeof readLinkedRange>;
  }[];
};

type SessionProjects = {
  keys: string[];
  /** 시험 세션과 프로젝트를 모르는 세션은 `null`이다. 시작 폴더가 아직 안 적힌 세션은 없다. */
  keyOf: Map<string, string | null>;
};

/** 지운 훅이 막은 결과는 훅이 막지 않은 실패로 본다. */
const withoutRemovedBlocks = (agents: Agent[], removedCalls: Set<string>) =>
  agents.map((agent): Agent => ({
    ...agent,
    events:
      agent.events?.map((event) =>
        event.kind === "result" && removedCalls.has(event.call)
          ? { ...event, blockedBy: null }
          : event,
      ) ?? null,
  }));

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

export const isDay = (text: string) =>
  DAY_SHAPE.test(text) && dayKey(new Date(dayRangeOf(text).fromMs)) === text;

const canReadFolder = (dir: string | null) =>
  dir === null
    ? false
    : readdir(dir).then(
        () => true,
        () => false,
      );

/** 볼 권한이 없는 폴더는 지워졌는지 알 수 없어 남아 있는 것으로 본다. */
const folderRemains = (folder: string) =>
  stat(folder).then(
    () => true,
    (error: unknown) => !isMissing(error),
  );

const lastDayOf = (calls: { atMs: number }[]) =>
  calls.length === 0
    ? null
    : dayKey(
        new Date(
          calls.reduce((latest, { atMs }) => Math.max(latest, atMs), -Infinity),
        ),
      );

const changedMsOf = (path: string) =>
  stat(path).then(
    ({ mtimeMs }) => mtimeMs,
    () => null,
  );

const pathsOf = ({ path, helpers }: SessionFile) => [path, ...helpers];

/** 고친 때가 늦은 것부터다. */
const stampSessions = async (
  sessionFiles: Map<string, string>,
): Promise<SessionFile[]> => {
  const files = await mapInBatches(
    [...sessionFiles],
    async ([session, path]) => {
      const ownMs = await changedMsOf(path);
      if (ownMs === null) return [];
      const helpers = await findSubagentFiles(path);
      const helperTimes = await mapInBatches(helpers, changedMsOf);

      return [
        {
          session,
          path,
          helpers,
          changedMs: helperTimes.reduce<number>(
            (latest, ms) => Math.max(latest, ms ?? latest),
            ownMs,
          ),
        },
      ];
    },
  );

  return files.flat().sort((a, b) => b.changedMs - a.changedMs);
};

const placeFiles = async (
  { hookLog, sessionFiles }: Logs,
  { config, home, index }: Settings,
): Promise<ReturnType<typeof placeSessions>> => {
  const found = await mapInBatches(
    [...sessionFiles],
    async ([session, path]) => {
      const folder = await findStartFolder(index, path);

      return folder === null ? [] : [{ session, folder }];
    },
  );
  const started = found.flat();
  const folders = [...new Set(started.map(({ folder }) => folder))];
  const seenFolders = new Map(
    await mapInBatches(folders, async (folder) => {
      const [clone, folderExists] = await Promise.all([
        findMainClone(folder, home),
        folderRemains(folder),
      ]);

      return [folder, { clone, folderExists }] as const;
    }),
  );
  const testFolders = foldersInside(folders, config.tempRoots);
  const linesBySession = Map.groupBy(hookLog.lines, ({ session }) => session);

  return placeSessions(
    started.map(({ session, folder }) => ({
      session,
      folder,
      ...(seenFolders.get(folder) ?? { clone: null, folderExists: true }),
      mainRepos: (linesBySession.get(session) ?? []).flatMap(
        ({ mainRepo }) => mainRepo ?? [],
      ),
      test: testFolders.has(folder),
    })),
    home,
  );
};

const agentsOf = async ({
  session,
  path,
  helpers,
}: SessionFile): Promise<AgentSource[]> => {
  const delegated = await mapInBatches(helpers, async (helper) => ({
    session,
    agent: basename(helper, ".jsonl"),
    delegated: { by: await readDelegatingCall(helper) },
    path: helper,
  }));

  return [{ session, agent: session, delegated: null, path }, ...delegated];
};

const titlesOf = async (config: Config, clone: string) => {
  const { titles } = await readWorkLog(config.workLogFile);

  return new Map(
    titles
      .filter(({ repo }) => repo === basename(clone))
      .map(({ track, title }) => [track, title]),
  );
};

/** 세션이 적힌 판정은 세션의 프로젝트를 따른다. 적힌 레포 이름은 세션이 없을 때만 본다. */
const judgmentsOf = (
  { files, row }: Project,
  projects: Project[],
  judgments: Judgment[],
): Judgment[] => {
  const sessions = new Set(files.map(({ session }) => session));
  const isOnlyName =
    projects.filter((project) => project.row.name === row.name).length === 1;

  return judgments.filter(({ session, repo }) =>
    session === null ? isOnlyName && repo === row.name : sessions.has(session),
  );
};

const createProjectOf = (projects: Project[]): PlacedRanges["projectOf"] => {
  const keyOf = new Map(
    projects.flatMap(({ row, files }) =>
      files.map(({ session }) => [session, row.key] as const),
    ),
  );

  return (session) => keyOf.get(session ?? "") ?? null;
};

const projectsIn = (places: ReturnType<typeof placeSessions>) =>
  [...places.values()].flatMap((place) => place?.project ?? []);

const countGuessed = (
  places: ReturnType<typeof placeSessions>,
): SessionPlacesResponse["guessed"] => {
  const guessed = Map.groupBy(
    [...places.values()].filter((place) => place?.guessed),
    (place) => place?.project,
  );

  return [...nameProjects(projectsIn(places))].flatMap(([clone, { key }]) => {
    const sessions = guessed.get(clone)?.length ?? 0;

    return sessions === 0 ? [] : [{ project: key, sessions }];
  });
};

/**
 * 바뀐 세션의 프로젝트를 낸다. 찾지 못한 세션이 있으면 모든 프로젝트다.
 * 자리는 담아 두고 모르는 세션이 나올 때만 `read`를 다시 부른다.
 */
export const createProjectFinder = (
  read: () => Promise<SessionProjects | null>,
) => {
  let known: SessionProjects | null = null;
  /** 줄에만 나온 세션이다. 줄마다 다시 찾지 않게 하고, 파일이 생기면 다시 찾는다. */
  const missing = new Set<string>();

  const isNew = ({ session, hasFile }: Touched) =>
    session !== null &&
    known?.keyOf.has(session) !== true &&
    (hasFile || !missing.has(session));

  return {
    findAll: async (): Promise<string[]> => {
      known = await read();

      return known?.keys ?? [];
    },
    findProjectsOf: async (touched: Touched[]): Promise<string[]> => {
      if (known === null || touched.some(isNew)) known = await read();
      if (known === null) return [];

      const { keys, keyOf } = known;
      const found = touched.map(({ session }) => {
        const key = session === null ? undefined : keyOf.get(session);
        if (session !== null && key === undefined) missing.add(session);

        return key;
      });

      return found.includes(undefined)
        ? keys
        : [...new Set(found.flatMap((key) => key ?? []))];
    },
  };
};

/** 색인에 이미 든 것으로만 찾는다. */
const createSessionLookup = (index: SessionIndex, files: SessionFile[]) => {
  const sessionOf = new Map(
    files.flatMap((file) =>
      pathsOf(file).map((path) => [path, file.session] as const),
    ),
  );
  const branches = index
    .branchesOf([...sessionOf.keys()])
    .flatMap(({ file, branch }) => {
      const session = sessionOf.get(file);

      return session === undefined ? [] : [{ session, branch }];
    });
  const sessionsAt = (paths: string[]) =>
    paths.flatMap((path) => sessionOf.get(path) ?? []);
  const pathsIn = (isWanted: (session: string) => boolean) =>
    [...sessionOf]
      .filter(([, session]) => isWanted(session))
      .map(([path]) => path);
  /** 이어 연 세션은 앞 세션의 행동을 베껴 갖고 있어, 어느 쪽의 것인지 정하려면 둘 다 본다. */
  const withCopies = (
    sessions: Set<string>,
    unasked: Set<string> = sessions,
  ): Set<string> => {
    const found = new Set(
      sessionsAt(
        index.filesSharing(
          pathsIn((session) => !sessions.has(session)),
          pathsIn((session) => unasked.has(session)),
        ),
      ),
    );

    return found.size === 0
      ? sessions
      : withCopies(sessions.union(found), found);
  };

  return {
    sessionsWith: (calls: string[]) => sessionsAt(index.filesWith(calls)),
    withCopies,
    branches,
    sessionsOn: (wanted: Set<string>) =>
      branches
        .filter(({ branch }) => wanted.has(branch))
        .map(({ session }) => session),
  };
};

const sessionsDeciding = (
  { kind, name }: NonNullable<ReturnType<typeof readWorkKey>>,
  {
    sessionsWith,
    sessionsOn,
    branches,
  }: ReturnType<typeof createSessionLookup>,
  hookLines: HookLine[],
  baseBranches: string[],
): string[] => {
  if (kind === "session") return [name];

  const tracked = new Set(
    kind === "branch"
      ? []
      : sessionsWith(
          hookLines.flatMap(({ track, call }) =>
            track === name && call !== null ? [call] : [],
          ),
        ),
  );
  const ownBranches =
    kind === "branch"
      ? [name]
      : branches
          .filter(({ session }) => tracked.has(session))
          .map(({ branch }) => branch);
  const related = new Set(
    findRelatedBranches({
      own: ownBranches,
      known: branches.map(({ branch }) => branch),
      baseBranches,
    }),
  );

  return [...tracked, ...sessionsOn(related)];
};

export const createDayReader = (settings: Settings) => {
  const { config, now, index } = settings;

  const findPlaces = async (logs: Logs) =>
    (await canReadFolder(config.sessionLogDir))
      ? placeFiles(logs, settings)
      : null;

  const findProjects = async (logs: Logs): Promise<Project[] | null> => {
    const [files, places] = await Promise.all([
      stampSessions(logs.sessionFiles),
      findPlaces(logs),
    ]);
    if (places === null) return null;

    const filesOf = Map.groupBy(
      files,
      ({ session }) => places.get(session)?.project,
    );

    return [...nameProjects(projectsIn(places))].map(([clone, row]) => ({
      clone,
      row,
      files: filesOf.get(clone) ?? [],
    }));
  };

  const readSessionProjects = async (
    logs: Logs,
  ): Promise<SessionProjects | null> => {
    const places = await findPlaces(logs);
    if (places === null) return null;

    const names = nameProjects(projectsIn(places));
    const found = await mapInBatches(
      [...logs.sessionFiles],
      async ([session, path]) => {
        const place = places.get(session);
        const key = place ? (names.get(place.project)?.key ?? null) : null;
        const isStarted =
          place !== undefined || (await findStartFolder(index, path)) !== null;

        return isStarted ? [[session, key] as const] : [];
      },
    );

    return {
      keys: [...names.values()].map(({ key }) => key),
      keyOf: new Map(found.flat()),
    };
  };

  /** 세션 파일과 그 맡긴 에이전트의 파일에 든 행동이다. */
  const readCallTimes = async (files: SessionFile[]) => {
    const paths = files.flatMap(pathsOf);
    await index.refresh(paths);

    return index.callTimesOf(paths);
  };

  /** `files`는 고친 때가 늦은 것부터다. 더 늦은 날이 나올 수 없으면 남은 파일을 읽지 않는다. */
  const findLastDay = async (
    [file, ...rest]: SessionFile[],
    latest: string | null = null,
  ): Promise<string | null> => {
    if (file === undefined) return latest;
    if (latest !== null && file.changedMs < dayRangeOf(latest).toMs) {
      return latest;
    }
    const day = lastDayOf(await readCallTimes([file]));
    const isLater = day !== null && (latest === null || day > latest);

    return findLastDay(rest, isLater ? day : latest);
  };

  const readLastDays = (projects: Project[]): Promise<ProjectRow[]> =>
    mapInBatches(projects, async ({ row, files }) => ({
      ...row,
      lastDay: await findLastDay(files),
    }));

  const findProject = async (logs: Logs, key: string) => {
    const projects = await findProjects(logs);
    if (projects === null) return "unreadable";
    const project = projects.find(({ row }) => row.key === key);

    return project === undefined ? "not-found" : { project, projects };
  };

  const countUnknown = async (
    { sessionFiles }: Logs,
    sessions: string[],
  ): Promise<SessionPlacesResponse["unknown"]> => {
    const wanted = new Set(sessions);
    const calls = await readCallTimes(
      await stampSessions(
        new Map([...sessionFiles].filter(([session]) => wanted.has(session))),
      ),
    );

    return {
      sessions: sessions.length,
      actions: calls.length,
      lastDay: lastDayOf(calls),
    };
  };

  /** `matched`는 이 요청에서 이미 색인에 맞춘 파일이다. */
  const readAgents = async (
    files: SessionFile[],
    matched: ReadonlySet<string>,
  ) => {
    const found = await mapInBatches(files, agentsOf);
    const agents = found.flat();
    await index.refresh(
      agents.map(({ path }) => path).filter((path) => !matched.has(path)),
    );

    return agents.map(({ path, ...agent }) => ({
      ...agent,
      events: index.eventsOf(path)?.events ?? null,
    }));
  };

  /** 그 작업의 행동과, 그것을 어느 작업에 넣을지 정하는 행동이 든 세션만 고른다. */
  const findSessionsOf = async (
    { files }: Project,
    work: string,
    hookLines: HookLine[],
    baseBranches: string[],
  ): Promise<SessionFile[]> => {
    const key = readWorkKey(work);
    if (key === null) return [];

    await index.refresh(files.flatMap(pathsOf));
    const lookup = createSessionLookup(index, files);
    const sessions = lookup.withCopies(
      new Set(sessionsDeciding(key, lookup, hookLines, baseBranches)),
    );

    return files.filter(({ session }) => sessions.has(session));
  };

  /** `dayFiles`에 없으면서, 거기 든 행동의 작업을 정하거나 같은 브랜치에서 한 행동이 든 세션이다. */
  const findOtherDeciding = (
    { files }: Project,
    dayFiles: SessionFile[],
    baseBranches: string[],
  ): SessionFile[] => {
    const lookup = createSessionLookup(index, files);
    const daySessions = new Set(dayFiles.map(({ session }) => session));
    const branches = findOwnAndParentBranches({
      own: lookup.branches
        .filter(({ session }) => daySessions.has(session))
        .map(({ branch }) => branch),
      baseBranches,
    });
    const deciding = lookup.withCopies(
      new Set([...daySessions, ...lookup.sessionsOn(branches)]),
    );

    return files.filter(
      ({ session }) => deciding.has(session) && !daySessions.has(session),
    );
  };

  /** `fromMs`부터의 행동이 든 세션과, 그 행동의 작업을 정하거나 같은 브랜치에서 일한 그 앞의 세션이다. */
  const readDayAgents = async (
    project: Project,
    {
      fromMs,
      baseBranches,
      matched,
    }: {
      fromMs: number;
      baseBranches: string[];
      matched: ReadonlySet<string>;
    },
  ) => {
    const dayFiles = project.files.filter(
      ({ changedMs }) => changedMs >= fromMs,
    );
    const dayAgents = await readAgents(dayFiles, matched);
    const others = findOtherDeciding(project, dayFiles, baseBranches);

    return [...dayAgents, ...(await readAgents(others, matched))];
  };

  const readProjectRecords = async (
    logs: Logs,
    {
      project,
      projects,
      fromMs,
      matched,
    }: {
      project: Project;
      projects: Project[];
      fromMs: number;
      matched: ReadonlySet<string>;
    },
  ): Promise<Omit<RangeRecords, "range">> => {
    const [titles, baseBranches] = await Promise.all([
      titlesOf(config, project.clone),
      readBaseBranches(project.clone),
    ]);

    return {
      files: withoutRemovedBlocks(
        await readDayAgents(project, { fromMs, baseBranches, matched }),
        logs.removedCalls,
      ),
      denies: logs.ruleLog.denies,
      hookLines: logs.hookLog.lines,
      titles,
      baseBranches,
      judgments: judgmentsOf(project, projects, logs.ruleLog.judgments),
      now: now(),
    };
  };

  const readRecords = async (logs: Logs, key: string, fromMs: number) => {
    const found = await findProject(logs, key);

    return typeof found === "string"
      ? found
      : readProjectRecords(logs, { ...found, fromMs, matched: new Set() });
  };

  return {
    readSessionProjects,
    readProjects: async (
      logs: Logs,
    ): Promise<ProjectRow[] | Extract<ApiErrorKey, "unreadable">> => {
      const projects = await findProjects(logs);

      return projects === null ? "unreadable" : readLastDays(projects);
    },
    readPlaces: async (
      logs: Logs,
    ): Promise<
      | Omit<SessionPlacesResponse, "measured">
      | Extract<ApiErrorKey, "unreadable">
    > => {
      const places = await findPlaces(logs);
      if (places === null) return "unreadable";
      const unknown = [...places].flatMap(([session, place]) =>
        place === null ? [session] : [],
      );

      return {
        guessed: countGuessed(places),
        unknown: await countUnknown(logs, unknown),
      };
    },
    /** `day`는 `isDay`를 지난 글자다. */
    readDay: async (
      logs: Logs,
      key: string,
      day: string,
    ): Promise<
      | Omit<DayResponse, "measured">
      | Extract<ApiErrorKey, "not-found" | "unreadable">
    > => {
      const records = await readRecords(logs, key, dayRangeOf(day).fromMs);

      return typeof records === "string"
        ? records
        : buildDay({
            ...records,
            project: key,
            day,
            gateLines: logs.hookLog.gateLines,
          });
    },
    readRangesWith: async (
      logs: Logs,
      {
        project: key,
        range,
        blocks,
        matched,
      }: {
        /** 고른 프로젝트의 열쇠다. `null`이면 모든 프로젝트다. */
        project: string | null;
        range: Range;
        /** 이미 이은 모든 막힘이다. */
        blocks: HookBlockRecord[];
        /** 이 요청에서 이미 색인에 맞춘 파일이다. */
        matched: ReadonlySet<string>;
      },
    ): Promise<PlacedRanges | ScopeError> => {
      const projects = await findProjects(logs);
      if (projects === null) return "unreadable";
      const chosen = projects.filter(
        ({ row }) => key === null || row.key === key,
      );
      if (key !== null && chosen.length === 0) return "not-found";
      const blockersOf = blockersIn(blocks);

      return {
        projectOf: createProjectOf(projects),
        ranges: await mapInBatches(chosen, async (project) => {
          const records = await readProjectRecords(logs, {
            project,
            projects,
            fromMs: range.fromMs,
            matched,
          });

          return {
            project: project.row.key,
            clone: project.clone,
            judgments: records.judgments,
            read: readLinkedRange({ ...records, range, blockersOf }),
          };
        }),
      };
    },
    /** `lastDay`는 `isDay`를 지난 글자다. 전체 색인이 끝나기를 기다리지 않는다. */
    readPeriod: async (
      logs: Logs,
      key: string,
      days: PeriodDays,
      lastDay: string,
    ): Promise<
      | Omit<PeriodResponse, "measured">
      | Extract<ApiErrorKey, "not-found" | "unreadable">
    > => {
      const { fromMs } = periodRangeOf(lastDay, days);
      const records = await readRecords(logs, key, fromMs);

      return typeof records === "string"
        ? records
        : buildPeriod({ ...records, project: key, days, lastDay });
    },
    /** `lastDay`는 `isDay`를 지난 글자다. 전체 색인이 끝나기를 기다리지 않는다. */
    readActivity: async (
      logs: Logs,
      key: string,
      lastDay: string,
    ): Promise<
      | Omit<ActivityResponse, "measured">
      | Extract<ApiErrorKey, "not-found" | "unreadable">
    > => {
      const found = await findProject(logs, key);
      if (typeof found === "string") return found;

      const isCounting = index.state().state === "building";
      const calls = isCounting ? [] : await readCallTimes(found.project.files);

      return buildActivity({
        project: key,
        lastDay,
        calls,
        firstCallMs: index.firstCallMs(),
        denies: withLinkedCalls(
          logs.ruleLog.denies,
          readBlockedResults(logs, index),
        ),
        hookLines: logs.hookLog.lines,
        isCounting,
      });
    },
    readWorkStages: async (
      logs: Logs,
      key: string,
      work: string,
    ): Promise<
      | Omit<WorkStagesResponse, "measured">
      | Extract<ApiErrorKey, "not-found" | "unreadable">
    > => {
      const found = await findProject(logs, key);
      if (typeof found === "string") return found;
      const { project } = found;
      const { lines } = logs.hookLog;

      const baseBranches = await readBaseBranches(project.clone);
      const files = await readAgents(
        await findSessionsOf(project, work, lines, baseBranches),
        new Set(),
      );
      const { calls, trackOfCall } = gatherCalls(files, lines);
      const { stages } = await readWorkLog(config.workLogFile);

      return (
        buildWorkStages({
          project: key,
          work,
          calls,
          ...placeWorks({ calls, trackOfCall, baseBranches }),
          notes: stages.filter(({ repo }) => repo === basename(project.clone)),
        }) ?? "not-found"
      );
    },
  };
};
