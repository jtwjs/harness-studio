import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { toolUse, writeRecords } from "../fixtures/records.ts";
import type { FoundProject } from "./found-projects.ts";
import { createIndexSync } from "./index-sync.ts";
import {
  openSessionIndex,
  type SessionIndex,
} from "./sources/session-index.ts";
import { context } from "./test/bdd.ts";

const NAMES = ["sample-notes", "sample-shop", "sample-tools"];

let dir: string;
let index: SessionIndex;
let sessionLogDir: string;

const fileOf = (name: string) => join(sessionLogDir, name, `${name}-1.jsonl`);
/** 찾은 것 셋을 모두 내고 `added`만 추가한 것으로 둔다. */
const foundWith = (...added: string[]): FoundProject[] =>
  NAMES.map((name, colorIndex) => ({
    clone: `/home/sample/work/${name}`,
    row: { key: name, name, short: name.slice(-2), colorIndex },
    isAdded: added.includes(name),
    sessionFiles: new Map([[`${name}-1`, fileOf(name)]]),
  }));
const indexed = () =>
  NAMES.filter((name) => index.eventsOf(fileOf(name)) !== null);

/** 맞추기를 `release`까지 붙잡고, 부른 것과 겹쳐 돈 수를 적는다. */
const syncWith = ({ isHeld = false } = {}) => {
  const runs: { files: string[]; kept: string[] }[] = [];
  const held = Promise.withResolvers<void>();
  let running = 0;
  let mostAtOnce = 0;
  let settledRuns = 0;
  if (!isHeld) held.resolve();
  const sync = createIndexSync({
    index: {
      ...index,
      refreshAll: async (files, kept = files) => {
        runs.push({ files, kept });
        running += 1;
        mostAtOnce = Math.max(mostAtOnce, running);
        await index.refreshAll(files, kept);
        await held.promise;
        running -= 1;
      },
    },
    onSettled: () => {
      settledRuns += 1;

      return Promise.resolve();
    },
  });

  return {
    sync,
    runs,
    release: held.resolve,
    mostAtOnce: () => mostAtOnce,
    settledRuns: () => settledRuns,
  };
};

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "playback-sync-"));
  const dirs = writeRecords(dir, {
    ruleLog: [],
    hookLog: [],
    repos: [],
    sessions: NAMES.map((name) => ({
      project: name,
      session: `${name}-1`,
      lines: [toolUse({ sessionId: `${name}-1`, call: `toolu_${name}` })],
    })),
  });
  sessionLogDir = dirs.sessions;
  index = await openSessionIndex({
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
    repoRoots: [],
  });
});

afterEach(() => {
  index.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("추가한 목록에 색인을 맞추기", () => {
  it("켠 뒤 처음에는 추가한 것을 모두 읽고, 추가하지 않은 것은 읽지 않는다", async () => {
    const { sync, settledRuns } = syncWith();
    sync.follow(foundWith("sample-notes", "sample-shop"));

    expect(index.state().state).toBe("building");
    expect(sync.reading().toSorted()).toEqual(["sample-notes", "sample-shop"]);

    await sync.settled();

    expect(indexed()).toEqual(["sample-notes", "sample-shop"]);
    expect(index.state().state).toBe("ready");
    expect(sync.reading()).toEqual([]);
    expect(settledRuns()).toBe(1);
  });

  context("목록이 마지막으로 맞춘 것과 같은 경우", () => {
    it("다시 맞추지 않는다", async () => {
      const { sync, runs, settledRuns } = syncWith();
      sync.follow(foundWith("sample-shop"));
      await sync.settled();
      sync.follow(foundWith("sample-shop"));
      await sync.settled();

      expect(runs).toHaveLength(1);
      expect(settledRuns()).toBe(1);
    });
  });

  context("맞춘 뒤 하나를 더 추가한 경우", () => {
    it("새로 추가한 것만 읽고 앞의 것은 남긴다", async () => {
      const { sync, runs } = syncWith();
      sync.follow(foundWith("sample-shop"));
      await sync.settled();
      sync.follow(foundWith("sample-notes", "sample-shop"));

      expect(index.state().state).toBe("building");
      expect(sync.reading()).toEqual(["sample-notes"]);

      await sync.settled();

      expect(runs.at(-1)?.files).toEqual([fileOf("sample-notes")]);
      expect(indexed()).toEqual(["sample-notes", "sample-shop"]);
    });
  });

  context("맞춘 뒤 하나를 뺀 경우", () => {
    it("읽는 중이라고 하지 않고 뺀 것의 파일을 지운다", async () => {
      const { sync } = syncWith();
      sync.follow(foundWith("sample-notes", "sample-shop"));
      await sync.settled();
      sync.follow(foundWith("sample-shop"));

      expect(index.state().state).toBe("ready");
      expect(sync.reading()).toEqual([]);

      await sync.settled();

      expect(indexed()).toEqual(["sample-shop"]);
    });
  });

  context("뺀 것을 다시 추가한 경우", () => {
    it("다시 읽는다", async () => {
      const { sync } = syncWith();
      for (const added of [["sample-shop"], [], ["sample-shop"]]) {
        sync.follow(foundWith(...added));
        await sync.settled();
      }

      expect(indexed()).toEqual(["sample-shop"]);
    });
  });

  context(
    "읽는 중에 또 추가하고 빼서 마지막 목록과 색인이 어긋날 수 있는 경우",
    () => {
      it("둘을 동시에 돌리지 않고, 끝난 뒤 마지막 목록으로 한 번 더 맞춘다", async () => {
        const { sync, runs, release, mostAtOnce } = syncWith({ isHeld: true });
        sync.follow(foundWith("sample-notes"));
        sync.follow(foundWith("sample-notes", "sample-shop"));
        sync.follow(foundWith("sample-tools"));
        release();
        await sync.settled();

        expect(runs).toHaveLength(2);
        expect(mostAtOnce()).toBe(1);
        expect(indexed()).toEqual(["sample-tools"]);
        expect(sync.reading()).toEqual([]);
      });
    },
  );
});
