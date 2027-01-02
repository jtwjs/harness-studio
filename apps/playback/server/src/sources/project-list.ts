import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isMissing } from "../config.ts";
import { fieldsOf, parseJson } from "./log-lines.ts";

type Entry = Record<string, unknown> & { clone: string };
type ListFile = Record<string, unknown> & { projects: Entry[] };
type Change = { add: string[]; remove: string[] };

export type ProjectList = {
  /** 본 클론의 경로다. 파일이 없으면 빈 배열이다. */
  read: () => Promise<string[] | "projects-unreadable">;
  change: (
    change: Change,
  ) => Promise<string[] | "projects-unreadable" | "projects-unsaved">;
};

const VERSION = 1;
const PRIVATE_FOLDER = 0o700;
const PRIVATE_FILE = 0o600;

export const projectListFileOf = (dataDir: string) =>
  join(dataDir, "projects.json");

const entryOf = (value: unknown): Entry | null => {
  const fields = fieldsOf(value);

  return typeof fields.clone === "string"
    ? { ...fields, clone: fields.clone }
    : null;
};

const listFileOf = (text: string): ListFile | "projects-unreadable" => {
  const fields = fieldsOf(parseJson(text)?.value);
  if (fields.version !== VERSION || !Array.isArray(fields.projects)) {
    return "projects-unreadable";
  }

  const projects = fields.projects.flatMap((value) => entryOf(value) ?? []);

  return projects.length === fields.projects.length
    ? { ...fields, projects }
    : "projects-unreadable";
};

const readListFile = async (
  file: string,
): Promise<ListFile | "projects-unreadable"> => {
  try {
    return listFileOf(await readFile(file, "utf8"));
  } catch (error) {
    return isMissing(error)
      ? { version: VERSION, projects: [] }
      : "projects-unreadable";
  }
};

const clonesOf = ({ projects }: ListFile) => projects.map(({ clone }) => clone);

const entriesAfter = (projects: Entry[], { add, remove }: Change): Entry[] => {
  const known = new Set(projects.map(({ clone }) => clone));
  const removed = new Set(remove);
  const added = [...new Set(add)].filter((clone) => !known.has(clone));

  return [
    ...projects.filter(({ clone }) => !removed.has(clone)),
    ...added.map((clone) => ({ clone })),
  ];
};

const save = async (
  dataDir: string,
  list: ListFile,
): Promise<"saved" | "projects-unsaved"> => {
  const file = projectListFileOf(dataDir);
  const draft = `${file}.${randomUUID()}`;

  try {
    await mkdir(dataDir, { recursive: true, mode: PRIVATE_FOLDER });
    await writeFile(draft, `${JSON.stringify(list, null, 2)}\n`, {
      mode: PRIVATE_FILE,
    });
    await rename(draft, file);

    return "saved";
  } catch {
    await rm(draft, { force: true }).catch(() => {});

    return "projects-unsaved";
  }
};

const changeFile = async (dataDir: string, change: Change) => {
  const list = await readListFile(projectListFileOf(dataDir));
  if (list === "projects-unreadable") return list;

  const projects = entriesAfter(list.projects, change);
  const isSame =
    projects.length === list.projects.length &&
    projects.every((entry, at) => entry === list.projects[at]);
  if (isSame) return clonesOf(list);

  const next = { ...list, projects };
  const result = await save(dataDir, next);

  return result === "saved" ? clonesOf(next) : result;
};

export const createProjectList = (dataDir: string): ProjectList => {
  let last: Promise<unknown> = Promise.resolve();

  return {
    read: async () => {
      const list = await readListFile(projectListFileOf(dataDir));

      return list === "projects-unreadable" ? list : clonesOf(list);
    },
    change: (change) => {
      const run = () => changeFile(dataDir, change);
      const done = last.then(run, run);
      last = done;

      return done;
    },
  };
};
