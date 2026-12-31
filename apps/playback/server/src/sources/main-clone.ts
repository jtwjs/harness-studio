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

/**
 * `.git`이 있는 가장 가까운 폴더다. 워크트리면 본 클론이 아니라 워크트리다.
 * 지워진 폴더여도 남아 있는 윗폴더에서 이어 찾는다.
 */
export const findCheckout = async (
  folder: string,
  home: string,
): Promise<string | null> => {
  const isHomeOrAbove = isInside(home, folder);
  if (isHomeOrAbove) return null;

  const stats = await stat(join(folder, ".git")).catch(() => null);
  if (stats?.isDirectory() || stats?.isFile()) return folder;

  const parent = dirname(folder);

  return parent === folder ? null : findCheckout(parent, home);
};

export const findMainClone = async (
  folder: string,
  home: string,
): Promise<string | null> => {
  const checkout = await findCheckout(folder, home);
  if (checkout === null) return null;

  const git = join(checkout, ".git");
  const stats = await stat(git).catch(() => null);

  return stats?.isFile() ? cloneOfGitFile(checkout, git) : checkout;
};
