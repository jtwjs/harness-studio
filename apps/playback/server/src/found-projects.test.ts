import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { userText, writeRecords } from "../fixtures/records.ts";
import { findProjects } from "./found-projects.ts";
import { openSessionIndex } from "./sources/session-index.ts";
import { findSessionFiles } from "./sources/session-log.ts";
import { context } from "./test/bdd.ts";

let dir: string;

const workIn = (name: string) => join(dir, "home", "work", name);
const cloneIn = (...names: string[]) => {
  const clone = join(dir, "home", ...names);
  mkdirSync(join(clone, ".git"), { recursive: true });

  return clone;
};

const findWith = async (
  sessions: Record<string, string>,
  added: string[],
  {
    isSessionLogGone = false,
    tempRoots = [] as string[],
    colors = new Map<string, number | null>(),
  } = {},
) => {
  const dirs = writeRecords(dir, {
    ruleLog: [],
    hookLog: [],
    repos: [],
    sessions: Object.entries(sessions).map(([session, cwd]) => ({
      project: session,
      session,
      lines: [userText({ sessionId: session, cwd })],
    })),
  });
  const settings = {
    config: {
      ruleLogDir: dirs.ruleLog,
      hookLogDir: dirs.hookLog,
      sessionLogDir: isSessionLogGone ? join(dir, "gone") : dirs.sessions,
      workLogFile: dirs.workLog,
      outsideHooksFile: join(dir, "outside-hooks.txt"),
      harnessDir: null,
      dataDir: join(dir, "data"),
      tempRoots,
    },
    home: join(dir, "home"),
  };
  const index = await openSessionIndex({ ...settings, repoRoots: [] });
  const sessionFiles = await findSessionFiles(settings.config.sessionLogDir);

  return findProjects(
    { hookLines: [], sessionFiles },
    { clones: added, colors },
    { ...settings, index },
  );
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-found-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("기록에서 프로젝트 찾기", () => {
  it("추가하지 않은 것도 모두 내고, 추가했는지와 그 세션 파일을 붙인다", async () => {
    const shop = cloneIn("work", "sample-shop");
    const notes = cloneIn("work", "notes");

    const found = await findWith(
      { "sess-0001": shop, "sess-0002": notes, "sess-0003": shop },
      [shop],
    );
    const byClone = new Map(
      found?.projects.map((project) => [project.clone, project]),
    );

    expect(found?.projects).toHaveLength(2);
    expect(byClone.get(shop)?.isAdded).toBe(true);
    expect([...(byClone.get(shop)?.sessionFiles.keys() ?? [])].sort()).toEqual([
      "sess-0001",
      "sess-0003",
    ]);
    expect(byClone.get(notes)?.isAdded).toBe(false);
    expect([...(byClone.get(notes)?.sessionFiles.keys() ?? [])]).toEqual([
      "sess-0002",
    ]);
  });

  it("추가하고 빼도 이름과 주소에 쓸 값과 약자가 그대로다", async () => {
    const shop = cloneIn("work", "sample-shop");
    const otherShop = cloneIn("other", "sample-shop");
    const sessions = { "sess-0001": shop, "sess-0002": otherShop };
    const rowsWith = async (added: string[]) =>
      (await findWith(sessions, added))?.projects.map(
        ({ row: { key, name, short } }) => ({ key, name, short }),
      );

    const before = await rowsWith([]);

    expect(before).toHaveLength(2);
    expect(await rowsWith([otherShop])).toEqual(before);
    expect(await rowsWith([shop, otherShop])).toEqual(before);
  });

  it("추가한 것에는 기억한 색을, 추가하지 않은 것에는 색이 없다고 붙인다", async () => {
    const shop = cloneIn("work", "sample-shop");
    const notes = cloneIn("work", "notes");

    const found = await findWith(
      { "sess-0001": shop, "sess-0002": notes },
      [shop],
      {
        colors: new Map([
          [shop, 4],
          [notes, 2],
        ]),
      },
    );

    expect(
      new Map(found?.projects.map(({ clone, row }) => [clone, row.colorIndex])),
    ).toEqual(
      new Map([
        [shop, 4],
        [notes, null],
      ]),
    );
  });

  context("추가한 프로젝트의 기록이 없는 경우", () => {
    it("목록에 남기고, 이름이 같은 다른 프로젝트의 주소는 바꾸지 않는다", async () => {
      const shop = cloneIn("work", "sample-shop");
      const gone = join(dir, "home", "other", "sample-shop");

      const found = await findWith({ "sess-0001": shop }, [gone]);
      const missing = found?.projects.find(({ clone }) => clone === gone);

      expect(found?.projects).toHaveLength(2);
      expect(found?.projects.find(({ clone }) => clone === shop)?.row.key).toBe(
        "sample-shop",
      );
      expect(missing?.isAdded).toBe(true);
      expect(missing?.sessionFiles.size).toBe(0);
    });
  });

  context("어느 프로젝트인지 모르는 세션이 있는 경우", () => {
    it("그 수만 세고, 임시 폴더의 시험 세션은 세지 않는다", async () => {
      const shop = cloneIn("work", "sample-shop");
      const temp = join(dir, "temp");

      const found = await findWith(
        {
          "sess-0001": shop,
          "sess-0002": workIn("gone"),
          "sess-0003": join(temp, "sample"),
        },
        [],
        { tempRoots: [temp] },
      );

      expect(found?.projects.map(({ clone }) => clone)).toEqual([shop]);
      expect(found?.unknownSessions).toBe(1);
      expect(found?.places.get("sess-0002")).toBeNull();
    });
  });

  context("세션 기록의 폴더를 못 읽는 경우", () => {
    it("빈 목록이 아니라 `null`을 낸다", async () => {
      expect(
        await findWith({}, [workIn("sample-shop")], { isSessionLogGone: true }),
      ).toBeNull();
    });
  });
});
