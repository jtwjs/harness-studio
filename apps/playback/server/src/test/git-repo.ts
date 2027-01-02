import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ISOLATED = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "sample",
  GIT_AUTHOR_EMAIL: "sample@example.com",
  GIT_COMMITTER_NAME: "sample",
  GIT_COMMITTER_EMAIL: "sample@example.com",
};
/** git 훅이 테스트를 돌리면 이 값들이 훅의 레포를 가리킨다. */
const HOOK_NAMES = ["GIT_DIR", "GIT_INDEX_FILE", "GIT_WORK_TREE", "GIT_PREFIX"];

/** 이 컴퓨터의 git 설정과 훅의 환경을 읽지 않게 한다. 돌려준 함수를 부르면 되돌린다. */
export const isolateGit = () => {
  const names = [...Object.keys(ISOLATED), ...HOOK_NAMES];
  const before = names.map((name) => [name, process.env[name]] as const);
  for (const name of HOOK_NAMES) delete process.env[name];
  Object.assign(process.env, ISOLATED);

  return () => {
    for (const [name, value] of before) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };
};

/** `folder`에 기준 브랜치가 `main`인 레포를 만든다. */
export const createGitRepo = (folder: string) => {
  const git = (args: string[], cwd = folder) => {
    const { success, stdout, stderr } = Bun.spawnSync(["git", ...args], {
      cwd,
      env: process.env,
    });
    if (!success) throw new Error(`git ${args[0]}: ${stderr.toString()}`);

    return stdout.toString().trim();
  };
  const write = (file: string, text = file, cwd = folder) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), text);
  };

  mkdirSync(folder, { recursive: true });
  git(["init", "--quiet", "--initial-branch=main"]);

  return {
    git,
    write,
    remove: (file: string, cwd = folder) => {
      rmSync(join(cwd, file));
    },
    /** 파일의 글은 제목이라, 같은 파일을 다시 커밋해도 바뀐 것이 있다. */
    commit: (subject: string, files: string[]) => {
      for (const file of files) write(file, subject);
      git(["add", "--all"]);
      git(["commit", "--quiet", "--allow-empty", "--message", subject]);
    },
    /** 지금 커밋까지 원격에서 받은 것으로 둔다. */
    markFetched: (branch = "main") => {
      git(["update-ref", `refs/remotes/origin/${branch}`, "HEAD"]);
    },
  };
};
