import { readdir, stat } from "node:fs/promises";
import { basename } from "node:path";
import { type Config, isInside, isMissing } from "./config.ts";
import type {
  ActivityResponse,
  ApiErrorKey,
  DayResponse,
  ProjectRow,
  SessionPlacesResponse,
  WorkStagesResponse,
} from "./contract.ts";
import { buildActivity } from "./model/activity.ts";
import { buildDay, dayRangeOf, gatherCalls } from "./model/day.ts";
import { dayKey } from "./model/hook-rows.ts";
import { nameProjects, placeSessions } from "./model/projects.ts";
import { buildWorkStages } from "./model/work-stages.ts";
import { findRelatedBranches, placeWorks, readWorkKey } from "./model/works.ts";
import { readBaseBranches } from "./sources/base-branch.ts";
import { firstFound, mapInBatches } from "./sources/file-memory.ts";
import type { HookLine, HookLog } from "./sources/hook-log.ts";
import { findMainClone } from "./sources/main-clone.ts";
import type { Touched } from "./sources/record-watch.ts";
import type { Judgment, RuleLog } from "./sources/rule-log.ts";
import { findStartFolder, type SessionIndex } from "./sources/session-index.ts";
import {
  findSubagentFiles,
  readDelegatingCall,
} from "./sources/session-log.ts";
import { readWorkLog } from "./sources/work-log.ts";

type Logs = {
  ruleLog: RuleLog;
  hookLog: HookLog;
  sessionFiles: Map<string, string>;
};
type Settings = {
  config: Config;
  home: string;
  now: () => Date;
  index: SessionIndex;
};

type SessionFile = { session: string; path: string; mtimeMs: number };
type Project = {
  clone: string;
  row: Omit<ProjectRow, "lastDay">;
  /** 고친 때가 늦은 것부터다. */
  files: SessionFile[];
};
type AgentSource = Pick<
  Parameters<typeof buildDay>[0]["files"][number],
  "session" | "agent" | "delegated"
> & { path: string };

type SessionProjects = {
  keys: string[];
  /** 시험 세션과 프로젝트를 모르는 세션은 `null`이다. 시작 폴더가 아직 안 적힌 세션은 없다. */
  keyOf: Map<string, string | null>;
};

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

const findChangedTimes = async (
  sessionFiles: Map<string, string>,
): Promise<SessionFile[]> => {
  const files = await mapInBatches(
    [...sessionFiles],
    async ([session, path]) => {
      const stats = await stat(path).catch(() => null);

      return stats === null ? [] : [{ session, path, mtimeMs: stats.mtimeMs }];
    },
  );

  return files.flat().sort((a, b) => b.mtimeMs - a.mtimeMs);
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
  const testFolders = new Set(
    folders.filter((folder) =>
      config.tempRoots.some((root) => isInside(folder, root)),
    ),
  );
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
}: SessionFile): Promise<AgentSource[]> => {
  const helpers = await mapInBatches(
    await findSubagentFiles(path),
    async (helper) => ({
      session,
      agent: basename(helper, ".jsonl"),
      delegated: { by: await readDelegatingCall(helper) },
      path: helper,
    }),
  );

  return [{ session, agent: session, delegated: null, path }, ...helpers];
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

/** `sessionOf`는 이미 색인에 맞춘 파일에서 그 세션으로 간다. */
const createSessionLookup = (
  index: SessionIndex,
  sessionOf: Map<string, string>,
) => {
  const sessionsWith = (calls: string[]) =>
    index.filesWith(calls).flatMap((path) => sessionOf.get(path) ?? []);
  /** 이어 연 세션은 앞 세션의 행동을 베껴 갖고 있어, 어느 쪽의 것인지 정하려면 둘 다 본다. */
  const withCopies = (sessions: Set<string>): Set<string> => {
    const own = [...sessionOf]
      .filter(([, session]) => sessions.has(session))
      .map(([path]) => path);
    const calls = index.callTimesOf(own).map(({ call }) => call);
    const wider = new Set([...sessions, ...sessionsWith(calls)]);

    return wider.size === sessions.size ? sessions : withCopies(wider);
  };

  return {
    sessionsWith,
    withCopies,
    branches: () =>
      index.branchesOf([...sessionOf.keys()]).flatMap(({ file, branch }) => {
        const session = sessionOf.get(file);

        return session === undefined ? [] : [{ session, branch }];
      }),
  };
};

const sessionsDeciding = (
  { kind, name }: NonNullable<ReturnType<typeof readWorkKey>>,
  { sessionsWith, branches }: ReturnType<typeof createSessionLookup>,
  hookLines: HookLine[],
  baseBranches: string[],
): string[] => {
  if (kind === "session") return [name];

  const worked = branches();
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
      : worked
          .filter(({ session }) => tracked.has(session))
          .map(({ branch }) => branch);
  const related = new Set(
    findRelatedBranches({
      own: ownBranches,
      known: worked.map(({ branch }) => branch),
      baseBranches,
    }),
  );

  return [
    ...tracked,
    ...worked
      .filter(({ branch }) => related.has(branch))
      .map(({ session }) => session),
  ];
};

export const createDayReader = (settings: Settings) => {
  const { config, now, index } = settings;

  const findPlaces = async (logs: Logs) =>
    (await canReadFolder(config.sessionLogDir))
      ? placeFiles(logs, settings)
      : null;

  const findProjects = async (logs: Logs): Promise<Project[] | null> => {
    const [files, places] = await Promise.all([
      findChangedTimes(logs.sessionFiles),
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

  const readLastDays = (projects: Project[]): Promise<ProjectRow[]> =>
    mapInBatches(projects, async ({ row, files }) => ({
      ...row,
      lastDay: await firstFound(
        files.map(({ path }) => path),
        async (path) => {
          await index.refresh([path]);

          return lastDayOf(index.callTimesOf([path]));
        },
      ),
    }));

  const findProject = async (logs: Logs, key: string) => {
    const projects = await findProjects(logs);
    if (projects === null) return "unreadable";
    const project = projects.find(({ row }) => row.key === key);

    return project === undefined ? "not-found" : { project, projects };
  };

  /** 세션 파일마다 그 파일과 맡긴 에이전트의 파일을 색인에 맞춘 뒤 낸다. */
  const refreshWithHelpers = async (sessionFiles: string[]) => {
    const found = await mapInBatches(sessionFiles, async (file) => [
      file,
      ...(await findSubagentFiles(file)),
    ]);
    await index.refresh(found.flat());

    return found;
  };

  /** 세션 파일과 그 맡긴 에이전트의 파일에 든 행동이다. */
  const readCallTimes = async (sessionFiles: string[]) =>
    index.callTimesOf((await refreshWithHelpers(sessionFiles)).flat());

  const countUnknown = async (
    { sessionFiles }: Logs,
    sessions: string[],
  ): Promise<SessionPlacesResponse["unknown"]> => {
    const calls = await readCallTimes(
      sessions.flatMap((session) => sessionFiles.get(session) ?? []),
    );

    return {
      sessions: sessions.length,
      actions: calls.length,
      lastDay: lastDayOf(calls),
    };
  };

  const readAgents = async (files: SessionFile[]) => {
    const found = await mapInBatches(files, agentsOf);
    const agents = found.flat();
    await index.refresh(agents.map(({ path }) => path));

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

    const found = await refreshWithHelpers(files.map(({ path }) => path));
    const sessionOf = new Map(
      files.flatMap(({ session }, at) =>
        (found[at] ?? []).map((path) => [path, session] as const),
      ),
    );
    const lookup = createSessionLookup(index, sessionOf);
    const sessions = lookup.withCopies(
      new Set(sessionsDeciding(key, lookup, hookLines, baseBranches)),
    );

    return files.filter(({ session }) => sessions.has(session));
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
      const found = await findProject(logs, key);
      if (typeof found === "string") return found;
      const { project, projects } = found;
      const { fromMs } = dayRangeOf(day);

      const [files, titles, baseBranches] = await Promise.all([
        readAgents(project.files.filter(({ mtimeMs }) => mtimeMs >= fromMs)),
        titlesOf(config, project.clone),
        readBaseBranches(project.clone),
      ]);

      return buildDay({
        project: key,
        day,
        files,
        denies: logs.ruleLog.denies,
        hookLines: logs.hookLog.lines,
        titles,
        baseBranches,
        judgments: judgmentsOf(project, projects, logs.ruleLog.judgments),
        now: now(),
      });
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
      const calls = isCounting
        ? []
        : await readCallTimes(found.project.files.map(({ path }) => path));

      return buildActivity({
        project: key,
        lastDay,
        calls,
        firstCallMs: index.firstCallMs(),
        denies: logs.ruleLog.denies,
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
