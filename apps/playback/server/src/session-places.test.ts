import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type RecordDirs,
  userText,
  writeRecords,
} from "../fixtures/records.ts";
import { findSessionPlaces } from "./session-places.ts";
import { openSessionIndex } from "./sources/session-index.ts";
import { findSessionFiles } from "./sources/session-log.ts";
import { context } from "./test/bdd.ts";

let dir: string;
let dirs: RecordDirs;

const sessionStartedIn = (session: string, folder: string) => ({
  project: folder,
  session,
  lines: [
    userText({ sessionId: session, cwd: join(dir, "home", "work", folder) }),
  ],
});

const placesIn = async (sessionLogDir: string) => {
  const settings = {
    config: {
      ruleLogDir: dirs.ruleLog,
      hookLogDir: dirs.hookLog,
      sessionLogDir,
      workLogFile: dirs.workLog,
      outsideHooksFile: join(dir, "outside-hooks.txt"),
      harnessDir: null,
      dataDir: join(dir, "data"),
      tempRoots: [],
    },
    home: join(dir, "home"),
  };
  const index = await openSessionIndex({ ...settings, repoRoots: [] });
  const sessionFiles = await findSessionFiles(sessionLogDir);

  return findSessionPlaces(
    { hookLines: [], sessionFiles },
    { ...settings, index },
  );
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-places-"));
  dirs = writeRecords(dir, {
    ruleLog: [],
    hookLog: [],
    repos: [],
    sessions: [
      sessionStartedIn("sess-0001", "sample-shop"),
      sessionStartedIn("sess-0002", "sample-shop-old"),
    ],
  });
  mkdirSync(join(dir, "home", "work", "sample-shop", ".git"), {
    recursive: true,
  });
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("세션의 프로젝트 찾기", () => {
  it("남아 있는 폴더의 세션은 그 레포로, 지워진 폴더의 세션은 이름으로 짐작한 레포로 낸다", async () => {
    const shop = join(dir, "home", "work", "sample-shop");

    expect(await placesIn(dirs.sessions)).toEqual(
      new Map([
        ["sess-0001", { project: shop, guessed: false }],
        ["sess-0002", { project: shop, guessed: true }],
      ]),
    );
  });

  context("세션 기록의 폴더를 못 읽는 경우", () => {
    it("빈 목록이 아니라 `null`을 낸다", async () => {
      expect(await placesIn(join(dir, "no-such-folder"))).toBeNull();
    });
  });
});
