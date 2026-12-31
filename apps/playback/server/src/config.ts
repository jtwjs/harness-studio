import { realpathSync } from "node:fs";
import { access, constants, readdir } from "node:fs/promises";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import type { FolderKey, FolderState, StatusResponse } from "./contract.ts";

export type Config = {
  ruleLogDir: string | null;
  hookLogDir: string | null;
  sessionLogDir: string | null;
  workLogFile: string;
  /** 사용자가 따로 둔 훅의 안내 글이다. 한 줄에 토막 하나다. */
  outsideHooksFile: string;
  /** 설치된 하네스의 폴더다. */
  harnessDir: string | null;
  dataDir: string;
  tempRoots: string[];
};

type RecordKey = Exclude<FolderKey, "data">;

const SETTINGS = {
  "rule-log": "PLAYBACK_RULE_LOG_DIR",
  "hook-log": "PLAYBACK_HOOK_LOG_DIR",
  "session-log": "PLAYBACK_SESSION_LOG_DIR",
  data: "PLAYBACK_DATA_DIR",
} as const satisfies Record<FolderKey, string>;

const WORK_LOG_SETTING = "PLAYBACK_WORK_LOG";
const OUTSIDE_HOOKS_SETTING = "PLAYBACK_OUTSIDE_HOOKS";
const HARNESS_SETTING = "PLAYBACK_HARNESS_DIR";

const FIXED_TEMP_ROOTS = [
  "/tmp",
  "/private/tmp",
  "/var/folders",
  "/private/var/folders",
];

export const readConfig = (
  env: Record<string, string | undefined>,
  home: string,
): Config => {
  const read = (name: string) => env[name] || null;
  const stateDir = read("XDG_STATE_HOME") ?? join(home, ".local", "state");
  const configDir = read("XDG_CONFIG_HOME") ?? join(home, ".config");
  const systemTempRoot = read("TMPDIR");

  return {
    ruleLogDir: read(SETTINGS["rule-log"]),
    hookLogDir:
      read(SETTINGS["hook-log"]) ?? join(home, ".claude", "harness-hook-log"),
    sessionLogDir:
      read(SETTINGS["session-log"]) ?? join(home, ".claude", "projects"),
    workLogFile:
      read(WORK_LOG_SETTING) ??
      join(configDir, "claude-harness", "work-log.jsonl"),
    outsideHooksFile:
      read(OUTSIDE_HOOKS_SETTING) ??
      join(configDir, "harness-studio", "playback", "outside-hooks.txt"),
    harnessDir: read(HARNESS_SETTING),
    dataDir:
      read(SETTINGS.data) ?? join(stateDir, "harness-studio", "playback"),
    tempRoots: systemTempRoot
      ? [systemTempRoot, ...FIXED_TEMP_ROOTS]
      : FIXED_TEMP_ROOTS,
  };
};

/** 아직 없는 경로는 있는 가장 가까운 윗폴더까지만 링크를 푼다. */
export const realPathOf = (path: string): string => {
  const absolute = resolve(path);
  try {
    return realpathSync(absolute);
  } catch {
    const parent = dirname(absolute);

    return parent === absolute
      ? absolute
      : join(realPathOf(parent), basename(absolute));
  }
};

export const isInside = (path: string, root: string) => {
  const fromRoot = relative(realPathOf(root), realPathOf(path));

  return (
    fromRoot !== ".." &&
    !fromRoot.startsWith(`..${sep}`) &&
    !isAbsolute(fromRoot)
  );
};

/** 같은 폴더가 여러 번 들어도 한 번만 본다. */
export const foldersInside = (folders: string[], roots: string[]) =>
  new Set(
    [...new Set(folders)].filter((folder) =>
      roots.some((root) => isInside(folder, root)),
    ),
  );

const MISSING_CODES = new Set(["ENOENT", "ENOTDIR"]);

export const isMissing = (error: unknown) =>
  error instanceof Error &&
  "code" in error &&
  typeof error.code === "string" &&
  MISSING_CODES.has(error.code);

const recordFolderState = async (
  dir: string | null,
  hasKnownLines: (dir: string) => Promise<boolean>,
): Promise<FolderState> => {
  if (dir === null) return "unset";

  try {
    await readdir(dir);
    await access(dir, constants.X_OK);
  } catch (error) {
    return isMissing(error) ? "missing" : "denied";
  }

  return (await hasKnownLines(dir)) ? "ok" : "no-known-lines";
};

/** 폴더에 쓸 수 있는지는 보지 않는다. */
export const dataFolderState = (
  { dataDir, ruleLogDir, hookLogDir, sessionLogDir }: Config,
  repoRoots: string[],
) => {
  const recordDirs = [ruleLogDir, hookLogDir, sessionLogDir].flatMap(
    (dir) => dir ?? [],
  );
  if (repoRoots.some((root) => isInside(dataDir, root))) return "inside-repo";
  if (recordDirs.some((root) => isInside(dataDir, root))) {
    return "inside-records";
  }

  return "ok";
};

export const checkFolders = async ({
  config,
  repoRoots,
  hasKnownLines,
}: {
  config: Config;
  repoRoots: string[];
  hasKnownLines: (key: FolderKey, dir: string) => Promise<boolean>;
}): Promise<StatusResponse["folders"]> => {
  const recordFolders: { key: RecordKey; path: string | null }[] = [
    { key: "rule-log", path: config.ruleLogDir },
    { key: "hook-log", path: config.hookLogDir },
    { key: "session-log", path: config.sessionLogDir },
  ];

  const records = await Promise.all(
    recordFolders.map(async ({ key, path }) => ({
      key,
      setting: SETTINGS[key],
      path,
      state: await recordFolderState(path, (dir) => hasKnownLines(key, dir)),
    })),
  );

  return [
    ...records,
    {
      key: "data",
      setting: SETTINGS.data,
      path: config.dataDir,
      state: dataFolderState(config, repoRoots),
    },
  ];
};
