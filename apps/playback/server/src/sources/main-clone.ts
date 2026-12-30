import { readFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { isInside } from "../config.ts";

const GIT_DIR_LINE = /^gitdir:[ \t]*(.+?)[ \t]*$/m;
const WORKTREE_GIT_DIR = /^(.+)\/\.git\/worktrees\/[^/]+$/;

/** `.git`이 파일이면 워크트리이거나 서브모듈이다. 서브모듈은 그 폴더가 본 클론이다. */
const cloneOfGitFile = async (folder: string, gitFile: string) => {
  const text = await readFile(gitFile, "utf8").catch(() => "");
  const gitDir = GIT_DIR_LINE.exec(text)?.[1];
  if (gitDir === undefined) return folder;

  return WORKTREE_GIT_DIR.exec(resolve(folder, gitDir))?.[1] ?? folder;
};

/** 지워진 폴더여도 남아 있는 윗폴더에서 이어 찾는다. */
export const findMainClone = async (
  folder: string,
  home: string,
): Promise<string | null> => {
  const isHomeOrAbove = isInside(home, folder);
  if (isHomeOrAbove) return null;

  const git = join(folder, ".git");
  const stats = await stat(git).catch(() => null);
  if (stats?.isDirectory()) return folder;
  if (stats?.isFile()) return cloneOfGitFile(folder, git);

  const parent = dirname(folder);

  return parent === folder ? null : findMainClone(parent, home);
};
