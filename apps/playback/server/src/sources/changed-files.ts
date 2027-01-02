import { realpath, stat } from "node:fs/promises";
import { join } from "node:path";
import { mapInBatches } from "./file-memory.ts";
import { gitHubRepoOf, pullRequestKey } from "./github-repo.ts";

export type ChangedFiles = {
  /** PR의 「레포#번호」마다, 합친 커밋이 바꾼 파일이다. 원격이 GitHub가 아니면 비어 있다. */
  merged: Map<string, string[]>;
  /** 로컬에 남은 브랜치마다, 기준 브랜치와 갈라진 곳부터 커밋한 파일이다. */
  branches: Map<string, string[]>;
  /** 워크트리에 지금 열린 브랜치마다, 커밋하지 않은 파일이다. */
  uncommitted: Map<string, string[]>;
};

type Worktree = { folder: string; branch: string | null };
/** 0이 아닌 종료 코드면 `GitFailure`를 던진다. */
type RunGit = (args: string[], folder?: string) => Promise<string>;

class GitFailure extends Error {
  readonly exitCode: number;

  constructor(exitCode: number) {
    super("git 명령이 실패했다");
    this.exitCode = exitCode;
  }
}

const TIMEOUT_MS = 3000;
/** `git merge-base`가 공통 조상이 없을 때 내는 종료 코드다. 다른 실패는 다른 수다. */
const NO_COMMON_ANCESTOR = 1;
const LOCAL = "refs/heads/";
const REMOTE = "refs/remotes/origin/";

const GIT = [
  "git",
  "--no-optional-locks",
  // 켜 둔 레포에서는 읽기만 해도 파일을 지켜보는 프로세스가 떠서 남는다.
  "-c",
  "core.fsmonitor=false",
];
const GIT_ENV = {
  GIT_TERMINAL_PROMPT: "0",
  // 일부만 받은 클론은 읽기 명령도 빠진 것을 원격에서 받아 온다.
  GIT_NO_LAZY_FETCH: "1",
};
/** 이름을 바꾼 파일을 옛 자리와 새 자리 둘로 낸다. */
const BOTH_PLACES = "--no-renames";

/** 앞의 빈칸은 제목이 비어도 커밋의 앞이 `\0\0`으로 남게 한다. */
const COMMIT_FORMAT = "--format=%x00 %s";
const COMMIT_START = "\0\0";
const ORIGIN_URL = /^origin\t(.+?) \(fetch\)/m;
const PR_AT_END = /\(#([1-9]\d*)\)$/;
/** `git status --porcelain=v1`의 줄은 상태 두 글자와 빈칸으로 시작한다. */
const STATUS_WIDTH = 3;

const wordsIn = (text: string) =>
  text.split("\0").filter((word) => word !== "");

const groupFiles = (found: (readonly [string, string[]])[]) =>
  new Map(
    [...Map.groupBy(found, ([key]) => key)].map(([key, entries]) => [
      key,
      entries.flatMap(([, files]) => files),
    ]),
  );

const mergedIn = (log: string, repo: string): ChangedFiles["merged"] =>
  groupFiles(
    log.split(COMMIT_START).flatMap((commit) => {
      const [subject = "", first, ...rest] = wordsIn(commit);
      const pr = PR_AT_END.exec(subject)?.[1];
      if (pr === undefined) return [];
      // git은 제목과 첫 파일 사이에 줄바꿈 하나를 넣는다.
      const files = first === undefined ? [] : [first.slice(1), ...rest];

      return [[pullRequestKey(repo, Number(pr)), files] as const];
    }),
  );

const worktreesIn = (list: string): Worktree[] =>
  list.split("\0\0").flatMap((entry) => {
    const lines = entry.split("\0");
    const valueOf = (name: string) =>
      lines.find((line) => line.startsWith(`${name} `))?.slice(name.length + 1);
    const folder = valueOf("worktree");
    const ref = valueOf("branch");

    return folder === undefined
      ? []
      : [{ folder, branch: ref?.slice(LOCAL.length) ?? null }];
  });

const findBase = (refs: string[], baseBranches: string[]) => {
  const firstIn = (place: string) =>
    baseBranches.map((name) => place + name).find((ref) => refs.includes(ref));
  const remote = firstIn(REMOTE) ?? null;

  return { remote, compared: remote ?? firstIn(LOCAL) ?? null };
};

const readRefs = async (run: RunGit) => {
  const text = await run([
    "for-each-ref",
    "--format=%(refname)",
    LOCAL,
    REMOTE,
  ]);

  return text.split("\n").filter((ref) => ref !== "");
};

const readOriginRepo = async (run: RunGit) => {
  const url = ORIGIN_URL.exec(await run(["remote", "-v"]))?.[1];

  return url === undefined ? null : gitHubRepoOf(url);
};

const readMerged = async (run: RunGit, base: string) => {
  const repo = await readOriginRepo(run);
  if (repo === null) return new Map<string, string[]>();
  const log = await run([
    "log",
    "--first-parent",
    "-z",
    "--name-only",
    BOTH_PLACES,
    "--no-show-signature",
    COMMIT_FORMAT,
    base,
    "--",
  ]);

  return mergedIn(log, repo);
};

const hasCommonAncestor = async (run: RunGit, base: string, ref: string) => {
  try {
    await run(["merge-base", base, ref]);

    return true;
  } catch (error) {
    if (error instanceof GitFailure && error.exitCode === NO_COMMON_ANCESTOR) {
      return false;
    }
    throw error;
  }
};

const readBranch = async (run: RunGit, base: string, ref: string) => {
  try {
    return wordsIn(
      await run([
        "diff",
        "-z",
        "--name-only",
        BOTH_PLACES,
        `${base}...${ref}`,
        "--",
      ]),
    );
  } catch (error) {
    if (await hasCommonAncestor(run, base, ref)) throw error;

    return [];
  }
};

const readBranches = async (run: RunGit, base: string, refs: string[]) =>
  new Map(
    await mapInBatches(
      refs,
      async (ref) =>
        [ref.slice(LOCAL.length), await readBranch(run, base, ref)] as const,
    ),
  );

/** 폴더가 지워졌으면 `ENOENT`, 그 자리에 파일이 있으면 `ENOTDIR`이다. */
const MISSING_CODES = ["ENOENT", "ENOTDIR"];

/** git은 잠근 워크트리의 폴더가 없어진 것을 목록에서 알리지 않는다. */
const isWorktreeThere = async ({ folder }: Worktree) => {
  try {
    await stat(join(folder, ".git"));

    return true;
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : null;
    if (MISSING_CODES.some((missing) => missing === code)) return false;
    throw error;
  }
};

const readWorktree = async (run: RunGit, { folder, branch }: Worktree) => {
  if (branch === null) return [];
  const text = await run(
    ["status", "--porcelain=v1", "-z", "--untracked-files=all", BOTH_PLACES],
    folder,
  );
  const files = wordsIn(text).map((line) => line.slice(STATUS_WIDTH));

  return [[branch, files] as const];
};

const readUncommitted = async (run: RunGit, clone: string) => {
  const [main, ...linked] = worktreesIn(
    await run(["worktree", "list", "--porcelain", "-z"]),
  );
  const cloneFolder = await realpath(clone);
  // `.git/worktrees/`가 아닌 곳에 기록이 있는 워크트리는 `findMainClone`이 본 클론으로 낸다.
  const isLinked = linked.some(({ folder }) => folder === cloneFolder);
  const [fromMain, fromLinked] = await Promise.all([
    // 서브모듈이면 git은 본 클론의 자리로 작업 폴더가 아니라 git 폴더를 낸다.
    main === undefined || isLinked
      ? []
      : readWorktree(run, { ...main, folder: clone }),
    mapInBatches(linked, async (worktree) =>
      (await isWorktreeThere(worktree)) ? readWorktree(run, worktree) : [],
    ),
  ]);

  return groupFiles([...fromMain, ...fromLinked.flat()]);
};

const gitIn =
  (clone: string, signal: AbortSignal): RunGit =>
  async (args, folder = clone) => {
    signal.throwIfAborted();
    const child = Bun.spawn([...GIT, ...args], {
      cwd: folder,
      env: { ...process.env, ...GIT_ENV },
      stdin: "ignore",
      stdout: "pipe",
      stderr: "ignore",
      signal,
    });
    const [text, exitCode] = await Promise.all([
      child.stdout.text(),
      child.exited,
    ]);
    if (exitCode !== 0) throw new GitFailure(exitCode);

    return text;
  };

const readAll = async (
  run: RunGit,
  clone: string,
  baseBranches: string[],
): Promise<ChangedFiles> => {
  const refs = await readRefs(run);
  const { remote, compared } = findBase(refs, baseBranches);
  const locals = refs.filter((ref) => ref.startsWith(LOCAL));
  const [merged, branches, uncommitted] = await Promise.all([
    remote === null ? new Map<string, string[]>() : readMerged(run, remote),
    compared === null
      ? new Map<string, string[]>()
      : readBranches(run, compared, locals),
    readUncommitted(run, clone),
  ]);

  return { merged, branches, uncommitted };
};

/**
 * 본 클론과 그 워크트리의 git을 읽기만 하고, 원격에서 받지 않는다.
 * 다른 작업 브랜치 위에 쌓은 브랜치에는 아래 브랜치의 파일도 든다.
 */
export const readChangedFiles = async ({
  clone,
  baseBranches,
  timeoutMs = TIMEOUT_MS,
}: {
  clone: string;
  baseBranches: string[];
  /** 기다리는 시간(ms)이다. */
  timeoutMs?: number;
}): Promise<ChangedFiles | "git-unreadable"> => {
  const stop = new AbortController();
  const timer = setTimeout(() => {
    stop.abort();
  }, timeoutMs);

  try {
    return await readAll(gitIn(clone, stop.signal), clone, baseBranches);
  } catch {
    return "git-unreadable";
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
};
