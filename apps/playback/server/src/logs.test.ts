import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  denyLine,
  hookLine,
  type Records,
  userText,
  writeRecords,
} from "../fixtures/records.ts";
import { createRecordReader, measuredOf } from "./logs.ts";
import { openSessionIndex } from "./sources/session-index.ts";
import { context } from "./test/bdd.ts";

const NOW = new Date(2026, 11, 20, 12);

let dir: string;

const readerWith = async (records: Partial<Records>) => {
  const dirs = writeRecords(dir, {
    ruleLog: [],
    hookLog: [],
    sessions: [],
    repos: [],
    ...records,
  });
  const settings = {
    config: {
      ruleLogDir: dirs.ruleLog,
      hookLogDir: dirs.hookLog,
      sessionLogDir: dirs.sessions,
      workLogFile: dirs.workLog,
      outsideHooksFile: join(dir, "outside-hooks.txt"),
      harnessDir: null,
      dataDir: join(dir, "data"),
      tempRoots: [],
    },
    home: join(dir, "home"),
  };
  const index = await openSessionIndex({ ...settings, repoRoots: [] });

  return { dirs, readRecords: createRecordReader({ ...settings, index }) };
};
const measuredWith = async (records: Pick<Records, "ruleLog" | "hookLog">) => {
  const { readRecords } = await readerWith(records);

  return measuredOf(await readRecords(), NOW);
};
const timeOf = (text: string | null) =>
  text === null ? null : new Date(text).getTime();

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-logs-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("기록을 센 범위", () => {
  it("두 기록을 합친 가장 이른 때와 가장 늦은 때를 낸다", async () => {
    const { from, to, readAt } = await measuredWith({
      ruleLog: [
        denyLine({ t: "2026-12-03T10:00:00+09:00" }),
        denyLine({ t: "2026-12-09T10:00:00+09:00" }),
      ],
      hookLog: [
        hookLine({ at: "2026-12-05T10:00:00" }),
        hookLine({ at: "2026-12-07T10:00:00" }),
      ],
    });

    expect(timeOf(from)).toBe(Date.parse("2026-12-03T10:00:00+09:00"));
    expect(timeOf(to)).toBe(Date.parse("2026-12-09T10:00:00+09:00"));
    expect(readAt).toBe(NOW.toISOString());
  });

  context("두 기록에 줄이 하나도 없는 경우", () => {
    it("범위를 비워 낸다", async () => {
      expect(await measuredWith({ ruleLog: [], hookLog: [] })).toMatchObject({
        from: null,
        to: null,
      });
    });
  });
});

describe("한 번 읽은 기록", () => {
  it("세션의 프로젝트를 한 번만 찾고, 다시 읽은 기록에서는 새로 찾는다", async () => {
    const { dirs, readRecords } = await readerWith({
      sessions: [
        {
          project: "sample-shop",
          session: "sess-0001",
          lines: [userText({ sessionId: "sess-0001", cwd: dir })],
        },
      ],
    });
    const logs = await readRecords();
    const found = await logs.findPlaces();
    rmSync(dirs.sessions, { recursive: true });

    expect(found?.size).toBe(1);
    expect(await logs.findPlaces()).toEqual(found);
    expect(await (await readRecords()).findPlaces()).toBeNull();
  });

  context("세션이 시작한 폴더가 지워진 경우", () => {
    it("훅 기록에 적힌 본 클론의 프로젝트로 찾는다", async () => {
      const shop = join(dir, "home", "work", "sample-shop");
      mkdirSync(join(shop, ".git"), { recursive: true });
      const startedIn = (session: string, cwd: string) => ({
        project: session,
        session,
        lines: [userText({ sessionId: session, cwd })],
      });
      const { readRecords } = await readerWith({
        hookLog: [hookLine({ session: "sess-0002", mainRepo: "sample-shop" })],
        sessions: [
          startedIn("sess-0001", shop),
          startedIn("sess-0002", join(dir, "home", "work", "gone")),
        ],
      });

      const places = await (await readRecords()).findPlaces();

      expect(places?.get("sess-0002")).toEqual({
        project: shop,
        guessed: false,
      });
    });
  });
});
