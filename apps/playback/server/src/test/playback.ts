import {
  closeSync,
  constants,
  mkdirSync,
  mkdtempSync,
  openSync,
  rmSync,
} from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { findProjects } from "../found-projects.ts";
import { createPlayback } from "../routes.ts";
import { createHookLogReader } from "../sources/hook-log.ts";
import {
  createProjectList,
  projectListFileOf,
} from "../sources/project-list.ts";
import { openSessionIndex } from "../sources/session-index.ts";
import { findSessionFiles } from "../sources/session-log.ts";

type Deps = Parameters<typeof createPlayback>[0];

/** 본 클론의 경로를 낸다. */
const findClones = async ({
  config,
  home,
}: Pick<Deps, "config" | "home">): Promise<string[]> => {
  const scratch = mkdtempSync(join(tmpdir(), "playback-clones-"));

  try {
    const index = await openSessionIndex({
      config: { ...config, dataDir: scratch },
      repoRoots: [],
    });
    const [hookLog, sessionFiles] = await Promise.all([
      createHookLogReader(config.hookLogDir)(),
      findSessionFiles(config.sessionLogDir),
    ]);
    const found = await findProjects(
      { hookLines: hookLog.lines, sessionFiles },
      { clones: [], colors: new Map() },
      { config, home, index },
    );

    return found?.projects.map(({ clone }) => clone) ?? [];
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
};

/** `names`는 본 클론의 폴더 이름이다. */
export const addProjects = async (
  deps: Pick<Deps, "config" | "home">,
  names: string[],
): Promise<void> => {
  const clones = await findClones(deps);
  await createProjectList(deps.config.dataDir).change({
    add: clones.filter((clone) => names.includes(basename(clone))),
    remove: [],
  });
};

const asked = new Set<ReturnType<typeof createPlayback>>();

/** 뒤에서 도는 색인 맞추기가 끝나기를 기다린다. 기록의 폴더를 지우기 앞에 부른다. */
export const settlePlaybacks = async (): Promise<void> => {
  const playbacks = [...asked];
  asked.clear();
  await Promise.all(playbacks.map(({ readAhead }) => readAhead()));
};

/**
 * 쓰는 쪽이 없는 파이프를 두어, 그것을 읽는 색인 맞추기를 붙잡는다.
 * 돌려준 함수를 부르면 놓아주고 파이프를 지운다.
 */
export const holdIndexing = (pipe: string): (() => Promise<void>) => {
  mkdirSync(dirname(pipe), { recursive: true });
  Bun.spawnSync(["mkfifo", pipe]);

  return async () => {
    const writer = openSync(pipe, constants.O_RDWR | constants.O_NONBLOCK);
    await Bun.sleep(50);
    closeSync(writer);
    rmSync(pipe);
  };
};

/** 목록 파일이 아직 없으면 첫 요청 앞에서 그때 찾은 프로젝트를 모두 추가한다. */
export const createPlaybackWithAll = (
  deps: Deps,
): ReturnType<typeof createPlayback> => {
  const playback = createPlayback(deps);
  const { dataDir } = deps.config;
  const addAll = async () => {
    if (await Bun.file(projectListFileOf(dataDir)).exists()) return;

    const add = await findClones(deps);
    await createProjectList(dataDir).change({ add, remove: [] });
  };
  let added: Promise<void> | null = null;
  const addOnce = () => {
    asked.add(playback);
    added ??= addAll();

    return added;
  };

  return {
    handle: async (request) => {
      await addOnce();

      return playback.handle(request);
    },
    readAhead: async () => {
      await addOnce();

      return playback.readAhead();
    },
  };
};
