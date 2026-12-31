import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { context } from "../test/bdd.ts";
import { findMainClone } from "./main-clone.ts";

describe("작업 폴더의 본 클론 찾기", () => {
  let home: string;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "pb-main-clone-"));
  });

  afterEach(() => {
    rmSync(home, { recursive: true, force: true });
  });

  const makeDir = (...parts: string[]) => {
    const dir = join(home, ...parts);
    mkdirSync(dir, { recursive: true });

    return dir;
  };

  const makeClone = () => {
    makeDir("sample-shop", ".git", "worktrees", "sample-shop-cart");

    return join(home, "sample-shop");
  };

  const makeWorktree = (folder: string, gitDir: string) => {
    const worktree = makeDir(folder);
    writeFileSync(join(worktree, ".git"), `gitdir: ${gitDir}\n`);

    return worktree;
  };

  context("본 클론이나 그 안의 폴더인 경우", () => {
    it("본 클론의 폴더를 낸다", async () => {
      const clone = makeClone();
      const deep = makeDir("sample-shop", "apps", "web");

      expect(await findMainClone(clone, home)).toBe(clone);
      expect(await findMainClone(deep, home)).toBe(clone);
    });
  });

  context("본 클론 밖에 둔 워크트리 안의 폴더인 경우", () => {
    it("워크트리가 아니라 본 클론의 폴더를 낸다", async () => {
      const clone = makeClone();
      const gitDir = join(clone, ".git", "worktrees", "sample-shop-cart");
      const worktree = makeWorktree("sample-shop-cart", gitDir);
      mkdirSync(join(worktree, "apps"));

      expect(await findMainClone(worktree, home)).toBe(clone);
      expect(await findMainClone(join(worktree, "apps"), home)).toBe(clone);
    });
  });

  context("워크트리가 본 클론을 상대 경로로 가리키는 경우", () => {
    it("워크트리의 폴더에서부터 풀어 본 클론을 낸다", async () => {
      const clone = makeClone();
      const worktree = makeWorktree(
        "sample-shop-cart",
        "../sample-shop/.git/worktrees/sample-shop-cart",
      );

      expect(await findMainClone(worktree, home)).toBe(clone);
    });
  });

  context("지워진 폴더인 경우", () => {
    it("본 클론 안이었으면 본 클론을 내고 밖이었으면 빈 값을 낸다", async () => {
      const clone = makeClone();
      const inside = join(clone, ".claude", "worktrees", "gone");

      expect(await findMainClone(inside, home)).toBe(clone);
      expect(await findMainClone(join(home, "gone"), home)).toBeNull();
    });
  });

  context("깃 폴더가 홈 폴더에만 있는 경우", () => {
    it("홈 폴더를 본 클론으로 보지 않는다", async () => {
      makeDir(".git");
      const notes = makeDir("notes");

      expect(await findMainClone(notes, home)).toBeNull();
      expect(await findMainClone(home, home)).toBeNull();
    });
  });
});
