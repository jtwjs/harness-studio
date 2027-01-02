import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  denyLine,
  hookLine,
  judgeLine,
  loadLine,
  type Records,
  userText,
  writeRecords,
} from "../fixtures/records.ts";
import { createRecordReader, type Logs, measuredOf } from "./logs.ts";
import {
  createProjectList,
  projectListFileOf,
} from "./sources/project-list.ts";
import { openSessionIndex } from "./sources/session-index.ts";
import * as sessionLog from "./sources/session-log.ts";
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

  const projectList = createProjectList(settings.config.dataDir);

  return {
    dirs,
    projectList,
    readRecords: createRecordReader({ ...settings, index, projectList }),
  };
};
const logsFrom = async (
  readRecords: ReturnType<typeof createRecordReader>,
): Promise<Logs> => {
  const logs = await readRecords();
  if (typeof logs === "string") throw new Error(logs);

  return logs;
};
const measuredWith = async (records: Pick<Records, "ruleLog" | "hookLog">) => {
  const { readRecords } = await readerWith(records);

  return measuredOf(await logsFrom(readRecords), NOW);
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

describe("추가한 프로젝트만 남긴 기록", () => {
  const SHOP = "sample-shop";
  const NOTES = "sample-notes";
  const cloneOf = (name: string) => join(dir, "home", "work", name);
  const startedIn = (session: string, cwd: string) => ({
    project: session,
    session,
    lines: [userText({ sessionId: session, cwd })],
  });
  /** 프로젝트 둘, 어느 프로젝트인지 모르는 세션, 세션 칸이 없는 줄이 있다. */
  const readerOfTwo = () => {
    for (const name of [SHOP, NOTES]) {
      mkdirSync(join(cloneOf(name), ".git"), { recursive: true });
    }
    const sessions = ["shop-1", "notes-1", "lost-1", undefined];

    return readerWith({
      ruleLog: sessions.flatMap((session, at) => [
        denyLine({ session, t: `2026-12-0${at + 2}T10:00:00+09:00` }),
        judgeLine({ session, t: `2026-12-0${at + 3}T10:00:00+09:00` }),
        loadLine({ session, t: `2026-12-0${at + 3}T09:00:00+09:00` }),
      ]),
      hookLog: [
        ...sessions.flatMap((session) => [
          hookLine({ session, call: "toolu_blocked" }),
          hookLine({ session, origin: "gate" }),
        ]),
        "깨진 줄",
      ],
      sessions: [
        startedIn("shop-1", cloneOf(SHOP)),
        startedIn("notes-1", cloneOf(NOTES)),
        startedIn("lost-1", join(dir, "gone", "cart")),
      ],
    });
  };
  const sessionsIn = ({ ruleLog, hookLog, sessionFiles }: Logs) => ({
    denies: ruleLog.denies.map(({ session }) => session),
    judgments: ruleLog.judgments.map(({ session }) => session),
    loads: ruleLog.loads.map(({ session }) => session),
    hookLines: hookLog.lines.map(({ session }) => session),
    gateLines: hookLog.gateLines.map(({ session }) => session),
    sessionFiles: [...sessionFiles.keys()],
  });
  const allOf = (sessions: string[]) => ({
    denies: sessions,
    judgments: sessions,
    loads: sessions,
    hookLines: sessions,
    gateLines: sessions,
    sessionFiles: sessions,
  });

  context("프로젝트 둘 가운데 하나를 추가한 경우", () => {
    it("그 프로젝트의 세션이 남긴 것만 낸다", async () => {
      const { projectList, readRecords } = await readerOfTwo();
      await projectList.change({ add: [cloneOf(SHOP)], remove: [] });

      expect(sessionsIn(await logsFrom(readRecords))).toEqual(
        allOf(["shop-1"]),
      );
    });

    it("찾은 프로젝트는 거르지 않고 추가했는지를 붙여 낸다", async () => {
      const { projectList, readRecords } = await readerOfTwo();
      await projectList.change({ add: [cloneOf(SHOP)], remove: [] });
      const { found } = await logsFrom(readRecords);

      expect(
        found.projects.map(({ row, isAdded }) => [row.key, isAdded]),
      ).toEqual([
        [NOTES, false],
        [SHOP, true],
      ]);
      expect(found.unknownSessions).toBe(1);
    });
  });

  context("추가한 프로젝트가 없는 경우", () => {
    it("줄을 내지 않지만 기록의 범위와 시작한 때와 깨진 줄의 수는 그대로다", async () => {
      const { readRecords } = await readerOfTwo();
      const logs = await logsFrom(readRecords);
      const { from, to } = measuredOf(logs, NOW);

      expect(sessionsIn(logs)).toEqual(allOf([]));
      expect(timeOf(from)).toBe(new Date("2026-12-01T10:00:00").getTime());
      expect(timeOf(to)).toBe(Date.parse("2026-12-06T10:00:00+09:00"));
      expect(logs.started).toEqual({
        blockMs: new Date("2026-12-01T10:00:00").getTime(),
        judgedMs: Date.parse("2026-12-03T10:00:00+09:00"),
      });
      expect(logs.hookLog.brokenLines).toBe(1);
    });
  });

  context("읽은 뒤에 프로젝트를 추가한 경우", () => {
    it("다음에 읽은 기록부터 든다", async () => {
      const { projectList, readRecords } = await readerOfTwo();
      await projectList.change({ add: [cloneOf(SHOP)], remove: [] });
      await readRecords();
      await projectList.change({ add: [cloneOf(NOTES)], remove: [] });

      expect(sessionsIn(await logsFrom(readRecords)).denies.toSorted()).toEqual(
        ["notes-1", "shop-1"],
      );
    });
  });

  context("기록을 읽는 동안 줄이 덧붙고 요청 셋이 더 온 경우", () => {
    it("셋은 다음 읽기 하나를 같이 쓰고, 덧붙은 줄도 낸다", async () => {
      const { dirs, projectList, readRecords } = await readerOfTwo();
      await projectList.change({ add: [cloneOf(SHOP)], remove: [] });
      const findFiles = sessionLog.findSessionFiles;
      const entered = Promise.withResolvers<void>();
      const held = Promise.withResolvers<void>();
      const read = spyOn(sessionLog, "findSessionFiles").mockImplementationOnce(
        async (folder) => {
          entered.resolve();
          await held.promise;

          return findFiles(folder);
        },
      );

      try {
        const first = logsFrom(readRecords);
        await entered.promise;
        const [file = ""] = readdirSync(dirs.hookLog);
        appendFileSync(
          join(dirs.hookLog, file),
          `${hookLine({ session: "shop-1", call: "toolu_late" })}\n`,
        );
        const asked = [1, 2, 3].map(() => logsFrom(readRecords));
        held.resolve();
        const later = await Promise.all(asked);
        await first;

        expect(read).toHaveBeenCalledTimes(2);
        for (const { hookLog } of later) {
          expect(hookLog.lines.map(({ call }) => call)).toContain("toolu_late");
        }
      } finally {
        read.mockRestore();
      }
    });
  });

  context("기록을 읽는 동안 프로젝트를 추가하고 다시 요청한 경우", () => {
    it("뒤의 요청은 추가한 프로젝트의 기록을 낸다", async () => {
      const { projectList, readRecords } = await readerOfTwo();
      const first = readRecords();
      await projectList.change({ add: [cloneOf(SHOP)], remove: [] });
      const second = await logsFrom(readRecords);
      await first;

      expect(sessionsIn(second)).toEqual(allOf(["shop-1"]));
    });
  });

  /** 한 번 찾은 것을 틀린 채로 들고 있으면 다른 프로젝트의 수가 섞인다. */
  describe("읽은 뒤 달라진 세션의 프로젝트", () => {
    const placesOf = async (
      readRecords: ReturnType<typeof createRecordReader>,
      session: string,
    ) => (await logsFrom(readRecords)).found.places.get(session)?.project;
    const fileOf = (sessions: string, session: string) =>
      join(sessions, session, `${session}.jsonl`);

    context("비어 있던 세션 파일에 폴더가 적힌 경우", () => {
      it("그 폴더의 프로젝트로 찾는다", async () => {
        const { dirs, readRecords } = await readerOfTwo();
        const file = fileOf(dirs.sessions, "shop-1");
        const text = await Bun.file(file).text();
        writeFileSync(file, "");
        const before = await placesOf(readRecords, "shop-1");
        writeFileSync(file, text);

        expect(before).toBeUndefined();
        expect(await placesOf(readRecords, "shop-1")).toBe(cloneOf(SHOP));
      });
    });

    context("세션 파일이 다른 폴더의 것으로 짧게 다시 쓰인 경우", () => {
      it("새 폴더의 프로젝트로 찾는다", async () => {
        const { dirs, readRecords } = await readerOfTwo();
        const file = fileOf(dirs.sessions, "shop-1");
        const line = (name: string) =>
          userText({ sessionId: "shop-1", cwd: cloneOf(name) });
        writeFileSync(file, `${line(SHOP)}\n${line(SHOP)}\n`);
        const before = await placesOf(readRecords, "shop-1");
        writeFileSync(file, `${line(NOTES)}\n`);

        expect(before).toBe(cloneOf(SHOP));
        expect(await placesOf(readRecords, "shop-1")).toBe(cloneOf(NOTES));
      });
    });

    context("폴더를 품던 본 클론이 사라진 경우", () => {
      it("그 폴더를 프로젝트로 본다", async () => {
        const { readRecords } = await readerWith({
          sessions: [startedIn("shop-1", join(cloneOf(SHOP), "apps"))],
        });
        mkdirSync(join(cloneOf(SHOP), "apps"), { recursive: true });
        mkdirSync(join(cloneOf(SHOP), ".git"));
        const before = await placesOf(readRecords, "shop-1");
        rmSync(join(cloneOf(SHOP), ".git"), { recursive: true });

        expect(before).toBe(cloneOf(SHOP));
        expect(await placesOf(readRecords, "shop-1")).toBe(
          join(cloneOf(SHOP), "apps"),
        );
      });
    });
  });

  context("세션 기록의 폴더를 읽지 못하는 경우", () => {
    it("기록 대신 읽지 못했다고 낸다", async () => {
      const { dirs, readRecords } = await readerOfTwo();
      rmSync(dirs.sessions, { recursive: true });

      expect(await readRecords()).toBe("unreadable");
    });

    context("추가한 목록 파일도 깨진 경우", () => {
      it("목록을 읽지 못했다고 낸다", async () => {
        const { dirs, readRecords } = await readerOfTwo();
        rmSync(dirs.sessions, { recursive: true });
        mkdirSync(join(dir, "data"), { recursive: true });
        writeFileSync(projectListFileOf(join(dir, "data")), "{");

        expect(await readRecords()).toBe("projects-unreadable");
      });
    });
  });

  context("세션이 시작한 폴더가 지워진 경우", () => {
    it("훅 기록에 적힌 본 클론의 프로젝트로 찾는다", async () => {
      const shop = cloneOf(SHOP);
      mkdirSync(join(shop, ".git"), { recursive: true });
      const { projectList, readRecords } = await readerWith({
        hookLog: [hookLine({ session: "shop-2", mainRepo: SHOP })],
        sessions: [
          startedIn("shop-1", shop),
          startedIn("shop-2", join(dir, "home", "work", "gone")),
        ],
      });
      await projectList.change({ add: [shop], remove: [] });
      const logs = await logsFrom(readRecords);

      expect(logs.found.places.get("shop-2")).toEqual({
        project: shop,
        guessed: false,
      });
      expect([...logs.sessionFiles.keys()].toSorted()).toEqual([
        "shop-1",
        "shop-2",
      ]);
    });
  });
});
