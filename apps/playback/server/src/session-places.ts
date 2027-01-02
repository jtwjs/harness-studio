import { readdir, stat } from "node:fs/promises";
import { type Config, foldersInside, isMissing } from "./config.ts";
import { placeSessions } from "./model/projects.ts";
import { mapInBatches } from "./sources/file-memory.ts";
import type { HookLine } from "./sources/hook-log.ts";
import { findMainClone } from "./sources/main-clone.ts";
import { findStartFolder, type SessionIndex } from "./sources/session-index.ts";

type SessionRecords = {
  hookLines: HookLine[];
  /** 세션 번호에서 본 세션 파일로 간다. */
  sessionFiles: Map<string, string>;
};
type Settings = {
  config: Config;
  home: string;
  index: SessionIndex;
};

export type SessionPlaces = ReturnType<typeof placeSessions>;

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

const placeFiles = async (
  { hookLines, sessionFiles }: SessionRecords,
  { config, home, index }: Settings,
): Promise<SessionPlaces> => {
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
  const linesBySession = Map.groupBy(hookLines, ({ session }) => session);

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

/** 세션 기록의 폴더를 못 읽으면 `null`이다. */
export const findSessionPlaces = async (
  records: SessionRecords,
  settings: Settings,
): Promise<SessionPlaces | null> =>
  (await canReadFolder(settings.config.sessionLogDir))
    ? placeFiles(records, settings)
    : null;
