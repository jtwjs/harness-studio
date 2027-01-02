import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { context } from "../test/bdd.ts";
import { createGitRepo, isolateGit } from "../test/git-repo.ts";
import { type ChangedFiles, readChangedFiles } from "./changed-files.ts";

type Repo = ReturnType<typeof createGitRepo>;

const sorted = (files: string[] | undefined) => files?.toSorted();

describe("레포의 바뀐 파일", () => {
  let restoreGit: () => void;
  let root: string;
  let clone: string;
  let repo: Repo;

  beforeAll(() => {
    restoreGit = isolateGit();
  });

  afterAll(() => {
    restoreGit();
  });

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), "pb-changed-files-")));
    clone = join(root, "sample-repo");
    repo = createGitRepo(clone);
    repo.setOrigin("git@github.com:Sample/Repo.git");
    repo.commit("first", ["README.md"]);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const read = async (
    baseBranches = ["main", "master"],
  ): Promise<ChangedFiles> => {
    const changed = await readChangedFiles({
      clone,
      baseBranches,
      timeoutMs: 20_000,
    });
    if (changed === "git-unreadable") throw new Error("git을 읽지 못했다");

    return changed;
  };
  const branchWith = (branch: string, files: string[]) => {
    repo.git(["switch", "--quiet", "--create", branch]);
    repo.commit(`work on ${branch}`, files);
    repo.git(["switch", "--quiet", "main"]);
  };

  context("원격 기준 브랜치에 PR을 합친 커밋이 있는 경우", () => {
    it("원격의 레포와 제목 끝의 번호마다 바뀐 파일을 모두 더해 낸다", async () => {
      repo.commit("feat: one (#1)", ["apps/store/one.ts", "한글 이름.md"]);
      repo.commit("fix: again (#1)", ["apps/admin/two.ts"]);
      repo.commit("fix (#2) in the middle", ["middle.ts"]);
      repo.commit("no number", ["none.ts"]);
      repo.markFetched();

      const { merged } = await read();

      expect([...merged.keys()]).toEqual(["sample/repo#1"]);
      expect(sorted(merged.get("sample/repo#1"))).toEqual([
        "apps/admin/two.ts",
        "apps/store/one.ts",
        "한글 이름.md",
      ]);
    });

    it("이름을 바꾼 파일은 옛 자리와 새 자리를 둘 다 낸다", async () => {
      repo.commit("first app", ["apps/store/moved.ts"]);
      mkdirSync(join(clone, "apps/admin"), { recursive: true });
      repo.git(["mv", "apps/store/moved.ts", "apps/admin/moved.ts"]);
      repo.git(["commit", "--quiet", "--message", "refactor: move (#3)"]);
      repo.markFetched();

      expect(sorted((await read()).merged.get("sample/repo#3"))).toEqual([
        "apps/admin/moved.ts",
        "apps/store/moved.ts",
      ]);
    });
  });

  context("로컬에 브랜치가 남은 경우", () => {
    it("갈라진 곳부터 커밋한 파일만 내고, 기준 브랜치에서 합쳐 온 것은 뺀다", async () => {
      branchWith("feature/store", ["apps/store/mine.ts"]);
      repo.commit("other (#4)", ["apps/admin/other.ts"]);
      repo.markFetched();
      repo.git(["switch", "--quiet", "feature/store"]);
      repo.git(["merge", "--quiet", "--no-edit", "main"]);

      expect((await read()).branches.get("feature/store")).toEqual([
        "apps/store/mine.ts",
      ]);
    });

    it("이름을 바꾼 파일은 옛 자리와 새 자리를 둘 다 낸다", async () => {
      repo.commit("first app", ["apps/store/moved.ts"]);
      repo.markFetched();
      repo.git(["switch", "--quiet", "--create", "feature/move"]);
      mkdirSync(join(clone, "apps/admin"), { recursive: true });
      repo.git(["mv", "apps/store/moved.ts", "apps/admin/moved.ts"]);
      repo.git(["commit", "--quiet", "--message", "move"]);

      expect(sorted((await read()).branches.get("feature/move"))).toEqual([
        "apps/admin/moved.ts",
        "apps/store/moved.ts",
      ]);
    });

    it("커밋이 없는 브랜치는 빈 목록으로 낸다", async () => {
      repo.markFetched();
      repo.git(["branch", "feature/empty"]);

      expect((await read()).branches.get("feature/empty")).toEqual([]);
    });

    it("이름이 「-」로 시작해도 브랜치로 읽는다", async () => {
      repo.markFetched();
      branchWith("feature/dash", ["apps/store/dash.ts"]);
      repo.git(["update-ref", "refs/heads/--output=x", "feature/dash"]);

      expect((await read()).branches.get("--output=x")).toEqual([
        "apps/store/dash.ts",
      ]);
      expect(readdirSync(clone)).not.toContain("x");
    });

    // 지금 동작이다. 아래 브랜치의 파일을 가르는 법은 없다.
    it("다른 브랜치 위에 쌓은 브랜치에는 아래 브랜치의 파일도 든다", async () => {
      repo.markFetched();
      repo.git(["switch", "--quiet", "--create", "feature/below"]);
      repo.commit("below", ["apps/store/below.ts"]);
      repo.git(["switch", "--quiet", "--create", "feature/above"]);
      repo.commit("above", ["apps/admin/above.ts"]);

      expect(sorted((await read()).branches.get("feature/above"))).toEqual([
        "apps/admin/above.ts",
        "apps/store/below.ts",
      ]);
    });
  });

  context("기준 브랜치와 공통 조상이 없는 브랜치가 섞인 경우", () => {
    it("그 브랜치만 빈 목록으로 내고 나머지는 읽는다", async () => {
      repo.markFetched();
      branchWith("feature/store", ["apps/store/mine.ts"]);
      repo.git(["switch", "--quiet", "--orphan", "sample-pages"]);
      repo.commit("pages", ["index.html"]);

      const { branches } = await read();

      expect(branches.get("sample-pages")).toEqual([]);
      expect(branches.get("feature/store")).toEqual(["apps/store/mine.ts"]);
    });
  });

  context("원격 기준 브랜치가 로컬보다 앞선 경우", () => {
    it("원격 기준 브랜치와 견준다", async () => {
      repo.git(["switch", "--quiet", "--create", "ahead"]);
      repo.commit("merged elsewhere (#5)", ["apps/admin/merged.ts"]);
      repo.markFetched();
      repo.git(["switch", "--quiet", "--create", "feature/new"]);
      repo.commit("new", ["apps/store/new.ts"]);

      expect((await read()).branches.get("feature/new")).toEqual([
        "apps/store/new.ts",
      ]);
    });
  });

  context("원격 기준 브랜치가 없는 경우", () => {
    it("합친 커밋은 비우고, 브랜치는 로컬 기준 브랜치와 견준다", async () => {
      repo.commit("local only (#6)", ["local.ts"]);
      branchWith("feature/store", ["apps/store/mine.ts"]);

      const { merged, branches } = await read();

      expect(merged.size).toBe(0);
      expect(branches.get("feature/store")).toEqual(["apps/store/mine.ts"]);
    });
  });

  context("원격의 주소가 없거나 GitHub가 아닌 경우", () => {
    it("합친 커밋은 비우고 브랜치는 읽는다", async () => {
      repo.commit("merged (#7)", ["apps/admin/merged.ts"]);
      repo.markFetched();
      branchWith("feature/store", ["apps/store/mine.ts"]);

      for (const change of [
        ["config", "remote.origin.url", "https://example.com/sample/repo.git"],
        ["config", "--unset", "remote.origin.url"],
      ]) {
        repo.git(change);
        const { merged, branches } = await read();

        expect(merged.size).toBe(0);
        expect(branches.get("feature/store")).toEqual(["apps/store/mine.ts"]);
      }
    });
  });

  context("기준 브랜치가 어디에도 없는 경우", () => {
    it("합친 커밋과 브랜치를 비우고 커밋 전 파일은 낸다", async () => {
      repo.write("apps/store/draft.ts");

      const { merged, branches, uncommitted } = await read(["develop"]);

      expect(merged.size).toBe(0);
      expect(branches.size).toBe(0);
      expect(uncommitted.get("main")).toEqual(["apps/store/draft.ts"]);
    });
  });

  context("워크트리에 커밋하지 않은 파일이 있는 경우", () => {
    it("그 브랜치의 고친 파일 · 새 파일 · 옮긴 파일의 두 자리를 낸다", async () => {
      repo.commit("files", [
        ".gitignore",
        "apps/store/edited.ts",
        "apps/store/moved.ts",
      ]);
      const tree = join(root, "sample-tree");
      repo.git(["worktree", "add", "--quiet", "-b", "feature/tree", tree]);
      repo.write("apps/store/edited.ts", "edited", tree);
      repo.write("apps/new/src/한글 이름.ts", "new", tree);
      repo.git(["mv", "apps/store/moved.ts", "moved.ts"], tree);

      const { uncommitted } = await read();

      expect(sorted(uncommitted.get("feature/tree"))).toEqual([
        "apps/new/src/한글 이름.ts",
        "apps/store/edited.ts",
        "apps/store/moved.ts",
        "moved.ts",
      ]);
    });

    it("폴더를 지운 워크트리와 브랜치 없이 연 워크트리는 건너뛴다", async () => {
      const gone = join(root, "gone-tree");
      const locked = join(root, "locked-tree");
      const replaced = join(root, "replaced-tree");
      const detached = join(root, "detached-tree");
      repo.git(["worktree", "add", "--quiet", "-b", "feature/gone", gone]);
      repo.git(["worktree", "add", "--quiet", "-b", "feature/locked", locked]);
      repo.git(["worktree", "lock", locked]);
      repo.git(["worktree", "add", "--quiet", "-b", "feature/file", replaced]);
      repo.git(["worktree", "add", "--quiet", "--detach", detached]);
      repo.write("detached.ts", "detached", detached);
      rmSync(gone, { recursive: true });
      rmSync(locked, { recursive: true });
      rmSync(replaced, { recursive: true });
      repo.write("replaced-tree", "file", root);
      repo.write("apps/store/draft.ts");

      const { uncommitted } = await read();

      expect(uncommitted.get("main")).toEqual(["apps/store/draft.ts"]);
      expect(uncommitted.get("feature/gone") ?? []).toEqual([]);
      expect(uncommitted.get("feature/locked") ?? []).toEqual([]);
      expect(uncommitted.get("feature/file") ?? []).toEqual([]);
      expect([...uncommitted.values()].flat()).not.toContain("detached.ts");
    });
  });

  context("본 클론이 다른 레포의 서브모듈인 경우", () => {
    it("커밋하지 않은 파일을 낸다", async () => {
      const outer = createGitRepo(join(root, "outer-repo"));
      outer.git([
        "-c",
        "protocol.file.allow=always",
        "submodule",
        "--quiet",
        "add",
        clone,
        "inner",
      ]);
      clone = join(root, "outer-repo", "inner");
      repo.write("apps/store/draft.ts", "draft", clone);

      expect((await read()).uncommitted.get("main")).toEqual([
        "apps/store/draft.ts",
      ]);
    });
  });

  context("git 폴더를 따로 둔 레포의 워크트리를 읽는 경우", () => {
    it("그 워크트리의 파일을 본 클론의 브랜치에 넣지 않는다", async () => {
      const tree = join(root, "sample-tree");
      repo.git(["init", "--quiet", "--separate-git-dir", join(root, "store")]);
      repo.git(["worktree", "add", "--quiet", "-b", "feature/tree", tree]);
      repo.write("apps/store/draft.ts", "draft", tree);
      clone = tree;

      const { uncommitted } = await read();

      expect(uncommitted.get("feature/tree")).toEqual(["apps/store/draft.ts"]);
      expect(uncommitted.get("main") ?? []).toEqual([]);
    });
  });

  context("git을 읽을 수 없는 경우", () => {
    it("레포가 아닌 폴더면 못 읽었다고 낸다", async () => {
      const plain = join(root, "plain");
      mkdirSync(plain);

      expect(
        await readChangedFiles({ clone: plain, baseBranches: ["main"] }),
      ).toBe("git-unreadable");
    });

    it("폴더가 없으면 못 읽었다고 낸다", async () => {
      expect(
        await readChangedFiles({
          clone: join(root, "nowhere"),
          baseBranches: ["main"],
        }),
      ).toBe("git-unreadable");
    });

    it("정한 시간을 넘으면 못 읽었다고 낸다", async () => {
      expect(
        await readChangedFiles({ clone, baseBranches: ["main"], timeoutMs: 0 }),
      ).toBe("git-unreadable");
    });
  });

  it("레포의 어느 파일도 바꾸지 않는다", async () => {
    repo.markFetched();
    branchWith("feature/store", ["apps/store/mine.ts"]);
    // 고친 때만 달라진 파일이 있으면, 잠그고 읽는 git은 색인을 새로 쓴다.
    repo.write("README.md", "first");
    const snapshot = () =>
      readdirSync(clone, { recursive: true, encoding: "utf8" })
        .toSorted()
        .map((name) => {
          const path = join(clone, name);

          return statSync(path).isFile()
            ? [name, Bun.hash(readFileSync(path))]
            : [name];
        });
    const before = snapshot();

    await read();

    expect(snapshot()).toEqual(before);
  });
});
