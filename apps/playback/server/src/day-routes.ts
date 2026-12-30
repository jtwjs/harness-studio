import { readdir, stat } from "node:fs/promises";
import { basename } from "node:path";
import { type Config, isInside, isMissing } from "./config.ts";
import type {
  ActivityResponse,
  ApiErrorKey,
  DayResponse,
  ProjectRow,
  SessionPlacesResponse,
} from "./contract.ts";
import { buildActivity } from "./model/activity.ts";
import { buildDay, dayRangeOf } from "./model/day.ts";
import { dayKey } from "./model/hook-rows.ts";
import { nameProjects, placeSessions } from "./model/projects.ts";
import { readBaseBranches } from "./sources/base-branch.ts";
import { firstFound, mapInBatches } from "./sources/file-memory.ts";
import type { HookLog } from "./sources/hook-log.ts";
import { findMainClone } from "./sources/main-clone.ts";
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

  /** 세션 파일과 그 맡긴 에이전트의 파일에 든 행동이다. */
  const readCallTimes = async (sessionFiles: string[]) => {
    const found = await mapInBatches(sessionFiles, async (file) => [
      file,
      ...(await findSubagentFiles(file)),
    ]);
    const files = found.flat();
    await index.refresh(files);

    return index.callTimesOf(files);
  };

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

  const readAgents = async ({ files }: Project, fromMs: number) => {
    const found = await mapInBatches(
      files.filter(({ mtimeMs }) => mtimeMs >= fromMs),
      agentsOf,
    );
    const agents = found.flat();
    await index.refresh(agents.map(({ path }) => path));

    return agents.map(({ path, ...agent }) => ({
      ...agent,
      events: index.eventsOf(path)?.events ?? null,
    }));
  };

  return {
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
      const projects = await findProjects(logs);
      if (projects === null) return "unreadable";
      const project = projects.find(({ row }) => row.key === key);
      if (project === undefined) return "not-found";

      const [files, titles, baseBranches] = await Promise.all([
        readAgents(project, dayRangeOf(day).fromMs),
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
      const projects = await findProjects(logs);
      if (projects === null) return "unreadable";
      const project = projects.find(({ row }) => row.key === key);
      if (project === undefined) return "not-found";

      const isCounting = index.state().state === "building";
      const calls = isCounting
        ? []
        : await readCallTimes(project.files.map(({ path }) => path));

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
  };
};
