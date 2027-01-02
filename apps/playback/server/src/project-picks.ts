import { sep } from "node:path";
import { type Config, dataFolderState } from "./config.ts";
import type {
  ApiErrorKey,
  ChangeAddedRequest,
  ChangeAddedResponse,
  FoundProjectsResponse,
  ProjectPick,
} from "./contract.ts";
import { stampSessions } from "./day-routes.ts";
import { type FoundProjects, withAdded } from "./found-projects.ts";
import type { IndexSync } from "./index-sync.ts";
import type { Logs, Unread } from "./logs.ts";
import { dayKey } from "./model/hook-rows.ts";
import { fieldsOf, parseJson } from "./sources/log-lines.ts";
import type { ProjectList } from "./sources/project-list.ts";

type Refused = Extract<
  ApiErrorKey,
  "not-found" | "projects-unreadable" | "projects-unsaved" | "unreadable"
>;

const shortenHome = (folder: string, home: string) =>
  folder === home || folder.startsWith(`${home}${sep}`)
    ? `~${folder.slice(home.length)}`
    : folder;

export const readPicks = async (
  { found }: Logs,
  home: string,
): Promise<Omit<FoundProjectsResponse, "measured">> => {
  const files = await stampSessions(
    new Map(found.projects.flatMap(({ sessionFiles }) => [...sessionFiles])),
  );

  return {
    projects: found.projects.map(
      ({ clone, row, isAdded, sessionFiles }): ProjectPick => {
        const latest = files.find(({ session }) => sessionFiles.has(session));

        return {
          key: row.key,
          name: row.name,
          short: row.short,
          folder: shortenHome(clone, home),
          lastDay: latest ? dayKey(new Date(latest.changedMs)) : null,
          sessions: sessionFiles.size,
          isAdded,
        };
      },
    ),
    unknownSessions: found.unknownSessions,
  };
};

const isJson = ({ headers }: Request) =>
  headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() ===
  "application/json";

const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/** 꼴이 틀리거나 같은 프로젝트를 더하면서 빼면 `null`이다. */
export const readChange = async (
  request: Request,
): Promise<ChangeAddedRequest | null> => {
  if (!isJson(request)) return null;

  const { add, remove } = fieldsOf(parseJson(await request.text())?.value);
  if (!isTexts(add) || !isTexts(remove)) return null;

  return add.some((key) => remove.includes(key)) ? null : { add, remove };
};

const clonesOf = ({ projects }: FoundProjects, keys: string[]) =>
  projects.flatMap(({ row, clone }) => (keys.includes(row.key) ? clone : []));

/** 하나라도 모르는 프로젝트를 더하려 하면 아무것도 저장하지 않는다. */
export const changeAdded = async (
  { add, remove }: ChangeAddedRequest,
  {
    config,
    dataRepoRoots,
    projectList,
    readRecords,
    sync,
  }: {
    config: Config;
    dataRepoRoots: string[];
    projectList: ProjectList;
    readRecords: () => Promise<Logs | Unread>;
    sync: IndexSync;
  },
): Promise<ChangeAddedResponse | Refused> => {
  // 목록 파일에는 이 컴퓨터의 경로가 들어, 레포 안에 쓰면 커밋될 수 있다.
  if (dataFolderState(config, dataRepoRoots) !== "ok") {
    return "projects-unsaved";
  }

  const logs = await readRecords();
  if (typeof logs === "string") return logs;

  const known = new Set(logs.found.projects.map(({ row }) => row.key));
  if (!add.every((key) => known.has(key))) return "not-found";

  const saved = await projectList.change({
    add: clonesOf(logs.found, add),
    remove: clonesOf(logs.found, remove),
  });
  if (typeof saved === "string") return saved;

  const { projects } = withAdded(logs.found, saved.clones);
  sync.follow(projects);

  return {
    added: projects.flatMap(({ row, isAdded }) => (isAdded ? row.key : [])),
  };
};
