import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkFolders, type Config, readConfig } from "./config.ts";
import type { FolderKey } from "./contract.ts";

const HOME = "/home/sample";

describe("설정 읽기", () => {
  describe("환경 변수가 비어 있는 경우", () => {
    test("규칙 기록 폴더는 정해지지 않는다", () => {
      expect(readConfig({}, HOME).ruleLogDir).toBeNull();
    });

    test("훅 기록 폴더와 세션 기록 폴더는 홈 폴더 아래의 기본 자리다", () => {
      expect(readConfig({}, HOME)).toMatchObject({
        hookLogDir: join(HOME, ".claude", "harness-hook-log"),
        sessionLogDir: join(HOME, ".claude", "projects"),
      });
    });

    test("하네스 폴더는 정해지지 않는다", () => {
      expect(readConfig({}, HOME).harnessDir).toBeNull();
    });

    test("작업 기록은 홈 폴더의 설정 폴더 아래다", () => {
      expect(readConfig({}, HOME).workLogFile).toBe(
        join(HOME, ".config", "claude-harness", "work-log.jsonl"),
      );
    });

    test("자료 폴더는 홈 폴더의 상태 폴더 아래다", () => {
      expect(readConfig({}, HOME).dataDir).toBe(
        join(HOME, ".local", "state", "harness-studio", "playback"),
      );
    });
  });

  describe("상태 폴더의 환경 변수가 있는 경우", () => {
    test("자료 폴더는 그 상태 폴더 아래다", () => {
      const config = readConfig({ XDG_STATE_HOME: "/state/sample" }, HOME);

      expect(config.dataDir).toBe(
        join("/state/sample", "harness-studio", "playback"),
      );
    });
  });

  describe("설정 폴더의 환경 변수가 있는 경우", () => {
    test("작업 기록은 그 설정 폴더 아래다", () => {
      const config = readConfig({ XDG_CONFIG_HOME: "/config/sample" }, HOME);

      expect(config.workLogFile).toBe(
        join("/config/sample", "claude-harness", "work-log.jsonl"),
      );
    });
  });

  describe("폴더 설정 다섯과 작업 기록 설정이 채워진 경우", () => {
    test("설정의 값을 쓴다", () => {
      const config = readConfig(
        {
          PLAYBACK_RULE_LOG_DIR: "/records/rule-log",
          PLAYBACK_HOOK_LOG_DIR: "/records/hook-log",
          PLAYBACK_SESSION_LOG_DIR: "/records/sessions",
          PLAYBACK_DATA_DIR: "/data/playback",
          PLAYBACK_WORK_LOG: "/records/work-log.jsonl",
          PLAYBACK_HARNESS_DIR: "/plugins/harness",
        },
        HOME,
      );

      expect(config).toMatchObject({
        ruleLogDir: "/records/rule-log",
        hookLogDir: "/records/hook-log",
        sessionLogDir: "/records/sessions",
        dataDir: "/data/playback",
        workLogFile: "/records/work-log.jsonl",
        harnessDir: "/plugins/harness",
      });
    });
  });

  describe("규칙 기록 폴더 설정이 빈 글자인 경우", () => {
    test("규칙 기록 폴더는 정해지지 않는다", () => {
      const config = readConfig({ PLAYBACK_RULE_LOG_DIR: "" }, HOME);

      expect(config.ruleLogDir).toBeNull();
    });
  });
});

describe("폴더 상태 가르기", () => {
  let root: string;

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), "pb-config-")));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const makeDir = (name: string) => {
    const dir = join(root, name);
    mkdirSync(dir, { recursive: true });

    return dir;
  };

  const configOf = (over: Partial<Config> = {}): Config => ({
    ruleLogDir: makeDir("rule-log"),
    hookLogDir: makeDir("hook-log"),
    sessionLogDir: makeDir("sessions"),
    workLogFile: join(root, "work-log.jsonl"),
    harnessDir: null,
    dataDir: join(root, "data"),
    tempRoots: [],
    ...over,
  });

  const check = (
    config: Config,
    options: { repoRoots?: string[]; known?: boolean } = {},
  ) =>
    checkFolders({
      config,
      repoRoots: options.repoRoots ?? [],
      hasKnownLines: () => Promise.resolve(options.known ?? true),
    });

  const rowOf = async (
    key: FolderKey,
    config: Config,
    options: { repoRoots?: string[]; known?: boolean } = {},
  ) => {
    const folders = await check(config, options);

    return folders.find((folder) => folder.key === key);
  };

  describe("기록 폴더", () => {
    describe("설정이 빈 경우", () => {
      test("채울 설정의 이름과 함께 정해지지 않았다고 낸다", async () => {
        const row = await rowOf("rule-log", configOf({ ruleLogDir: null }));

        expect(row).toEqual({
          key: "rule-log",
          setting: "PLAYBACK_RULE_LOG_DIR",
          path: null,
          state: "unset",
        });
      });
    });

    describe("폴더가 없는 경우", () => {
      test("없다고 낸다", async () => {
        const ruleLogDir = join(root, "nowhere");
        const row = await rowOf("rule-log", configOf({ ruleLogDir }));

        expect(row).toMatchObject({ path: ruleLogDir, state: "missing" });
      });
    });

    describe("읽을 권한이 없는 경우", () => {
      test("권한이 없다고 낸다", async () => {
        const ruleLogDir = makeDir("locked");
        chmodSync(ruleLogDir, 0o000);

        const row = await rowOf("rule-log", configOf({ ruleLogDir }));
        chmodSync(ruleLogDir, 0o700);

        expect(row).toMatchObject({ state: "denied" });
      });
    });

    describe("아는 꼴의 줄이 하나도 없는 경우", () => {
      test("아는 줄이 없다고 낸다", async () => {
        const row = await rowOf("rule-log", configOf(), { known: false });

        expect(row).toMatchObject({ state: "no-known-lines" });
      });
    });

    describe("아는 꼴의 줄이 있는 경우", () => {
      test("읽을 수 있다고 낸다", async () => {
        const row = await rowOf("rule-log", configOf());

        expect(row).toMatchObject({ state: "ok" });
      });
    });

    describe("폴더마다 문제가 다른 경우", () => {
      test("예외 없이 폴더 넷의 상태를 정한 차례로 낸다", async () => {
        const folders = await check(
          configOf({ ruleLogDir: null, hookLogDir: join(root, "nowhere") }),
        );

        expect(folders.map((folder) => [folder.key, folder.state])).toEqual([
          ["rule-log", "unset"],
          ["hook-log", "missing"],
          ["session-log", "ok"],
          ["data", "ok"],
        ]);
      });
    });
  });

  describe("자료 폴더", () => {
    describe("레포 안을 가리키는 경우", () => {
      test("레포 안이라고 낸다", async () => {
        const repo = makeDir("repo");
        const config = configOf({ dataDir: join(repo, "data") });
        const row = await rowOf("data", config, { repoRoots: [repo] });

        expect(row).toMatchObject({ state: "inside-repo" });
      });
    });

    describe("레포 폴더 자체를 가리키는 경우", () => {
      test("레포 안이라고 낸다", async () => {
        const repo = makeDir("repo");
        const config = configOf({ dataDir: repo });
        const row = await rowOf("data", config, { repoRoots: [repo] });

        expect(row).toMatchObject({ state: "inside-repo" });
      });
    });

    describe("레포를 가리키는 링크의 아래를 가리키는 경우", () => {
      test("레포 안이라고 낸다", async () => {
        const repo = makeDir("repo");
        const link = join(root, "link");
        symlinkSync(repo, link);
        const config = configOf({ dataDir: join(link, "data") });
        const row = await rowOf("data", config, { repoRoots: [repo] });

        expect(row).toMatchObject({ state: "inside-repo" });
      });
    });

    describe("레포와 이름의 앞부분만 같은 다른 폴더를 가리키는 경우", () => {
      test("쓸 수 있다고 낸다", async () => {
        const repo = makeDir("repo");
        const config = configOf({ dataDir: join(root, "repo-2", "data") });
        const row = await rowOf("data", config, { repoRoots: [repo] });

        expect(row).toMatchObject({ state: "ok" });
      });
    });

    describe("기록 폴더 안을 가리키는 경우", () => {
      test("기록 폴더 안이라고 낸다", async () => {
        const hookLogDir = makeDir("hook-log");
        const config = configOf({
          hookLogDir,
          dataDir: join(hookLogDir, "playback"),
        });

        expect(await rowOf("data", config)).toMatchObject({
          state: "inside-records",
        });
      });
    });

    describe("레포 안이면서 기록 폴더 안인 경우", () => {
      test("레포 안이라고 낸다", async () => {
        const repo = makeDir("repo");
        const sessionLogDir = makeDir(join("repo", "sessions"));
        const config = configOf({
          sessionLogDir,
          dataDir: join(sessionLogDir, "data"),
        });
        const row = await rowOf("data", config, { repoRoots: [repo] });

        expect(row).toMatchObject({ state: "inside-repo" });
      });
    });

    describe("레포와 기록 폴더 밖이고 아직 없는 경우", () => {
      test("쓸 수 있다고 내고 폴더를 만들지 않는다", async () => {
        const config = configOf();
        const row = await rowOf("data", config);

        expect(row).toMatchObject({ state: "ok" });
        expect(existsSync(config.dataDir)).toBe(false);
      });
    });
  });
});
