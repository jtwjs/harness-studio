import { readdir, stat } from "node:fs/promises";
import { basename } from "node:path";
import { type Config, isInside, isMissing } from "./config.ts";
import type {
  ApiErrorKey,
  DayResponse,
  ProjectRow,
  SessionPlacesResponse,
} from "./contract.ts";
import { buildDay, dayRangeOf } from "./model/day.ts";
import { dayKey } from "./model/hook-rows.ts";
import { nameProjects, placeSessions } from "./model/projects.ts";
import { readBaseBranches } from "./sources/base-branch.ts";
import {
  createFileMemory,
  type FileMemory,
  firstFound,
  mapInBatches,
} from "./sources/file-memory.ts";
import type { HookLog } from "./sources/hook-log.ts";
import { findMainClone } from "./sources/main-clone.ts";
import type { RuleLog } from "./sources/rule-log.ts";
import {
  findSubagentFiles,
  readDelegatingCall,
  readFirstFacts,
  readSession,
  type SessionEvents,
} from "./sources/session-log.ts";
import { readWorkLog } from "./sources/work-log.ts";

type Logs = {
  ruleLog: RuleLog;
  hookLog: HookLog;
  sessionFiles: Map<string, string>;
};
type Settings = { config: Config; home: string };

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
type CallTime = { call: string; atMs: number };
type DayMemory = {
  events: FileMemory<SessionEvents>;
  /** 지금까지 부른 가장 이른 날의 0시다. */
  fromMs: number;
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

const readCallTimes = async (file: string): Promise<CallTime[] | null> => {
  const read = await readSession(file);

  return (
    read?.events
      .filter((event) => event.kind === "call")
      .map(({ call, atMs }) => ({ call, atMs })) ?? null
  );
};

const lastDayOf = (calls: CallTime[]) =>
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
  startFolders: FileMemory<string>,
  { config, home }: Settings,
): Promise<ReturnType<typeof placeSessions>> => {
  const folderOf = await startFolders.readAll([...sessionFiles.values()]);
  const started = [...sessionFiles].flatMap(([session, path]) => {
    const folder = folderOf.get(path) ?? null;

    return folder === null ? [] : [{ session, folder }];
  });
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
  const { config } = settings;
  const startFolders = createFileMemory(
    async (file) => (await readFirstFacts(file)).startFolder,
  );
  const newestCalls = createFileMemory(readCallTimes);
  const unknownCalls = createFileMemory(readCallTimes);
  /** `readAll`이 넘기지 않은 파일을 버려서 프로젝트마다 따로 둔다. */
  const dayMemories = new Map<string, DayMemory>();

  const findPlaces = async (logs: Logs) =>
    (await canReadFolder(config.sessionLogDir))
      ? placeFiles(logs, startFolders, settings)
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

  const readLastDays = async (projects: Project[]): Promise<ProjectRow[]> => {
    const newest = await newestCalls.readAll(
      projects.flatMap(({ files }) =>
        files.slice(0, 1).map(({ path }) => path),
      ),
    );

    return mapInBatches(projects, async ({ row, files }) => {
      const [first = "", ...older] = files.map(({ path }) => path);
      const lastDay =
        lastDayOf(newest.get(first) ?? []) ??
        (await firstFound(older, async (path) =>
          lastDayOf((await readCallTimes(path)) ?? []),
        ));

      return { ...row, lastDay };
    });
  };

  const countUnknown = async (
    { sessionFiles }: Logs,
    sessions: string[],
  ): Promise<SessionPlacesResponse["unknown"]> => {
    const files = await mapInBatches(
      sessions.flatMap((session) => sessionFiles.get(session) ?? []),
      async (file) => [file, ...(await findSubagentFiles(file))],
    );
    const callsOf = await unknownCalls.readAll(files.flat());
    const calls = [...callsOf.values()].flatMap((read) => read ?? []);

    return {
      sessions: sessions.length,
      actions: new Set(calls.map(({ call }) => call)).size,
      lastDay: lastDayOf(calls),
    };
  };

  const memoryFor = (clone: string, fromMs: number): DayMemory => {
    const last = dayMemories.get(clone);
    const memory = {
      events: last?.events ?? createFileMemory(readSession),
      fromMs: Math.min(last?.fromMs ?? fromMs, fromMs),
    };
    dayMemories.set(clone, memory);

    return memory;
  };

  const readAgents = async ({ clone, files }: Project, fromMs: number) => {
    const memory = memoryFor(clone, fromMs);
    const kept = await mapInBatches(
      files.filter(({ mtimeMs }) => mtimeMs >= memory.fromMs),
      async (file) => ({
        isInDay: file.mtimeMs >= fromMs,
        agents: await agentsOf(file),
      }),
    );
    const eventsOf = await memory.events.readAll(
      kept.flatMap(({ agents }) => agents.map(({ path }) => path)),
    );

    return kept
      .filter(({ isInDay }) => isInDay)
      .flatMap(({ agents }) => agents)
      .map(({ path, ...agent }) => ({
        ...agent,
        events: eventsOf.get(path)?.events ?? null,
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
      });
    },
  };
};
