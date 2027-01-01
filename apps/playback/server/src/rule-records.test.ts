import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  denyLine,
  hookLine,
  judgeLine,
  type JudgeLine,
  localSeconds,
  type RecordDirs,
  type Records,
  ruleFile,
  sampleRecords,
  toolResult,
  toolUse,
  writeRecords,
} from "../fixtures/records.ts";
import type {
  RuleDetailResponse,
  RulesResponse,
  RuleVerdict,
} from "./contract.ts";
import { createPlayback } from "./routes.ts";
import { context } from "./test/bdd.ts";

const NOW = new Date(2026, 11, 20, 12);

let dir: string;
let dirs: RecordDirs;
let log: ReturnType<typeof spyOn<Console, "log">>;

const playbackWith = (tempRoots: string[] = []) =>
  createPlayback({
    config: {
      ruleLogDir: dirs.ruleLog,
      hookLogDir: dirs.hookLog,
      sessionLogDir: dirs.sessions,
      workLogFile: dirs.workLog,
      outsideHooksFile: join(dir, "outside-hooks.txt"),
      harnessDir: null,
      dataDir: join(dir, "data"),
      tempRoots,
    },
    home: join(dir, "home"),
    now: () => NOW,
  });
const handlerWith = (...options: Parameters<typeof playbackWith>) =>
  playbackWith(...options).handle;

const sampleRepo = () => join(dirs.repos, "sample-repo");

const ask = async (path: string, handler = handlerWith()) => {
  const response = await handler(new Request(`http://127.0.0.1:4310${path}`));
  if (response === null) throw new Error("앱이 맡지 않은 경로다");

  return { status: response.status, body: await response.json() };
};

const rules = async (handler = handlerWith()) =>
  (await ask("/api/rules", handler)).body as RulesResponse;
const detail = async (path: string, handler = handlerWith()) =>
  (await ask(`/api/rules/${path}`, handler)).body as RuleDetailResponse;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-rules-"));
  dirs = writeRecords(dir, sampleRecords(NOW, join(dir, "repos")));
  log = spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(() => {
  log.mockRestore();
  rmSync(dir, { recursive: true, force: true });
});

describe("목록 경로", () => {
  it("훅은 어긋난 작업과 막은 횟수의 차례이고, 어느 훅인지 모르는 줄 다음에 글 규칙이 온다", async () => {
    const { rows, judgments, measured } = await rules();

    expect(rows.map(({ kind, id }) => id || kind)).toEqual([
      "detail-guard",
      "bare-guard",
      "repeat-guard",
      "subagent-guard",
      "beside-guard",
      "other-guard",
      "together-guard",
      "passing-hook",
      "skipping-hook",
      "hook-outside",
      "hook-unknown",
      "sample-mixed",
      "sample-kept",
      "sample-no-record",
    ]);
    expect(
      rows.slice(0, 5).map(({ drifted, blocked }) => [drifted, blocked]),
    ).toEqual([
      [{ part: 1, whole: 1 }, { value: 3 }],
      [{ part: 1, whole: 1 }, { value: 2 }],
      [{ part: 1, whole: 1 }, { value: 2 }],
      [{ part: 0, whole: 1 }, { value: 2 }],
      [{ part: 0, whole: 1 }, { value: 1 }],
    ]);
    expect(judgments).toEqual({
      must: { violated: 1, kept: 1, notApplicable: 0, unknown: 0 },
      recommended: { violated: 0, kept: 1, notApplicable: 0, unknown: 0 },
    });
    expect(measured.readAt).toBe(NOW.toISOString());
    expect(Date.parse(measured.from ?? "")).toBe(
      new Date(2026, 11, 11, 12, 1).getTime(),
    );
    expect(Date.parse(measured.to ?? "")).toBe(
      new Date(2026, 11, 19, 12, 2).getTime(),
    );
  });

  it("글 규칙의 줄에 판정의 수와 위반율을 내고 훅의 줄에는 내지 않는다", async () => {
    const { rows } = await rules();
    const rowOf = (id: string) => rows.find((row) => row.id === id);

    expect(rowOf("sample-mixed")).toMatchObject({
      judgments: { violated: 1, kept: 1, notApplicable: 0, unknown: 0 },
      violationRate: { part: 1, whole: 2 },
    });
    expect(rowOf("sample-no-record")).toMatchObject({
      judgments: { none: "no-record" },
      violationRate: { none: "no-record" },
    });
    expect(rowOf("detail-guard")).toMatchObject({
      judgments: null,
      violationRate: null,
    });
  });

  describe("하네스 밖의 훅의 줄", () => {
    const blockedOf = async ({ handle }: ReturnType<typeof playbackWith>) => {
      const { rows } = await rules(handle);

      return rows.find(({ kind }) => kind === "hook-outside");
    };
    const writeOwnBlocks = () => {
      const block = (call: string, message: string) => [
        toolUse({ sessionId: "sess-own", cwd: sampleRepo(), call, message }),
        toolResult({
          sessionId: "sess-own",
          cwd: sampleRepo(),
          call,
          content:
            "PreToolUse:Bash hook error: [/home/user/.claude/hooks/own-guard.sh]: 예시",
        }),
      ];
      writeFileSync(
        join(dirs.sessions, "sample-repo", "sess-own.jsonl"),
        [
          ...block("own-a", "msg_1"),
          ...block("own-b", "msg_2"),
          ...block("own-c", "msg_2"),
        ]
          .map((line) => `${line}\n`)
          .join(""),
      );
    };

    context("거절 줄이 없고 세션 기록에만 막힌 결과가 있는 경우", () => {
      it("메시지마다 한 번 세고 돈 횟수는 기록 없음으로 낸다", async () => {
        writeOwnBlocks();
        const playback = playbackWith();
        await playback.readAhead();

        expect(await blockedOf(playback)).toMatchObject({
          blocked: { value: 2 },
          ran: { none: "no-record" },
        });
      });

      it("임시 폴더에서 시작한 세션의 막힘은 시험으로 센다", async () => {
        writeOwnBlocks();
        const playback = playbackWith([sampleRepo()]);
        await playback.readAhead();

        expect(await blockedOf(playback)).toMatchObject({
          blocked: { value: 0 },
          test: { blocked: 3 },
        });
      });
    });

    context("막힘이 하나도 없는 경우", () => {
      it("색인을 만드는 중이면 집계 중이고, 다 만들면 0이다", async () => {
        const playback = playbackWith();

        expect(await blockedOf(playback)).toMatchObject({
          blocked: { none: "counting" },
        });
        await playback.readAhead();
        expect(await blockedOf(playback)).toMatchObject({
          blocked: { value: 0 },
        });
      });
    });

    context("세션 기록의 폴더를 읽지 못한 경우", () => {
      it("0이 아니라 기록 없음이다", async () => {
        rmSync(dirs.sessions, { recursive: true });
        const playback = playbackWith();
        await playback.readAhead();

        expect(await blockedOf(playback)).toMatchObject({
          blocked: { none: "no-record" },
        });
      });
    });
  });

  context("세션이 임시 폴더에서 시작한 경우", () => {
    it("거절과 판정을 시험으로 세고 기본 수에 넣지 않는다", async () => {
      const { rows, judgments, noProjectViolations } = await rules(
        handlerWith([dir]),
      );
      const rowOf = (id: string) => rows.find((row) => row.id === id);

      expect(rowOf("detail-guard")).toMatchObject({
        blocked: { value: 0 },
        test: { blocked: 3, judged: 0 },
      });
      expect(rowOf("sample-mixed")).toMatchObject({
        test: { blocked: 0, judged: 2 },
      });
      expect(judgments).toEqual({
        must: { none: "no-record" },
        recommended: { none: "no-record" },
      });
      expect(noProjectViolations).toBe(0);
    });
  });
});

describe("고른 기간과 프로젝트의 목록 경로", () => {
  const LAST_WEEK = "days=7&lastDay=2026-12-20";
  const SHOP = "sample-shop";
  const NOTES = "sample-notes";
  type Turn = {
    calls: string[];
    at: Date;
    /** 거절 줄과 훅 기록의 막음을 남기는 훅이다. */
    blockedBy?: string;
    /** 거절 줄 없이 결과에만 남은 글이다. */
    refusedWith?: string;
    ranHooks?: string[];
  };
  const december = (day: number, minute: number) =>
    new Date(2026, 11, day, 10, minute);

  const sessionOf = (
    repo: string,
    session: string,
    branch: string,
    turns: Turn[],
  ): Pick<Records, "ruleLog" | "hookLog" | "sessions"> => {
    const cwd = join(dir, "repos", repo);
    const line = { sessionId: session, cwd };
    const called = turns.flatMap((turn) =>
      turn.calls.map((call) => ({ ...turn, call })),
    );

    return {
      ruleLog: called.flatMap(({ call, at, blockedBy }) =>
        blockedBy === undefined
          ? []
          : denyLine({
              t: at.toISOString(),
              repo,
              session,
              call,
              branch,
              hook: blockedBy,
              rule: `${blockedBy}/pattern-a`,
            }),
      ),
      hookLog: called.flatMap(({ call, at, blockedBy, ranHooks = [] }) =>
        [
          ...ranHooks.map((hook) => ({ hook, word: "pass" })),
          ...(blockedBy === undefined
            ? []
            : [{ hook: blockedBy, word: "blocked" }]),
        ].map((ran) =>
          hookLine({
            ...ran,
            at: localSeconds(at),
            repo,
            session,
            call,
            branch,
            mainRepo: repo,
          }),
        ),
      ),
      sessions: [
        {
          project: repo,
          session,
          lines: turns.flatMap(({ calls, at, blockedBy, refusedWith }) => [
            ...calls.map((call) =>
              toolUse({
                ...line,
                gitBranch: branch,
                timestamp: at.toISOString(),
                message: `msg_${calls[0]}`,
                call,
              }),
            ),
            ...calls.map((call) =>
              toolResult({
                ...line,
                timestamp: at.toISOString(),
                call,
                failed: blockedBy !== undefined || refusedWith !== undefined,
                content:
                  refusedWith ?? (blockedBy ? `[${blockedBy}] 예시` : "예시"),
              }),
            ),
          ]),
        },
      ],
    };
  };
  const writePeriodRecords = () => {
    rmSync(dirs.ruleLog, { recursive: true });
    rmSync(dirs.hookLog, { recursive: true });
    rmSync(dirs.sessions, { recursive: true });
    const parts = [
      sessionOf(SHOP, "shop-old", "feature/a", [
        { calls: ["o1"], at: december(5, 0), blockedBy: "old-guard" },
        { calls: ["o2"], at: december(5, 1) },
      ]),
      sessionOf(SHOP, "shop-a", "feature/a", [
        { calls: ["a1"], at: december(15, 0), blockedBy: "name-guard" },
        { calls: ["a2"], at: december(15, 5), blockedBy: "name-guard" },
        {
          calls: ["a3"],
          at: december(15, 9),
          ranHooks: ["name-guard", "scope-guard", "quiet-hook"],
        },
      ]),
      sessionOf(SHOP, "shop-b", "feature/b", [
        {
          calls: ["b1", "b2", "b3"],
          at: december(16, 0),
          blockedBy: "scope-guard",
        },
        { calls: ["b4"], at: december(16, 5) },
      ]),
      sessionOf(NOTES, "notes-a", "feature/a", [
        { calls: ["n1"], at: december(17, 0), blockedBy: "name-guard" },
        { calls: ["n2"], at: december(17, 5) },
        {
          calls: ["n3"],
          at: december(17, 9),
          refusedWith:
            "PreToolUse:Bash hook error: [/home/user/.claude/hooks/own-guard.sh]: 예시",
        },
        { calls: ["n4"], at: december(17, 12) },
      ]),
    ];
    const lost = denyLine({
      t: december(16, 30).toISOString(),
      session: undefined,
      call: undefined,
      hook: "name-guard",
      rule: "name-guard/pattern-a",
    });
    dirs = writeRecords(dir, {
      ruleLog: [...parts.flatMap(({ ruleLog }) => ruleLog), lost],
      hookLog: parts.flatMap(({ hookLog }) => hookLog),
      sessions: parts.flatMap(({ sessions }) => sessions),
      repos: [],
    });
    for (const repo of [SHOP, NOTES]) {
      mkdirSync(join(dirs.repos, repo, ".git"), { recursive: true });
    }
  };
  const listOf = async (query: string) => {
    const { handle, readAhead } = playbackWith();
    await readAhead();

    return (await ask(`/api/rules?${query}`, handle)).body as RulesResponse;
  };
  const namesIn = ({ rows }: RulesResponse) =>
    rows.map(({ kind, id }) => id || kind);
  const rowIn = ({ rows }: RulesResponse, name: string) =>
    rows.find(({ kind, id }) => (id || kind) === name);
  const blocksIn = ({ rows }: RulesResponse) =>
    rows.reduce(
      (sum, { blocked }) => sum + ("value" in blocked ? blocked.value : 0),
      0,
    );

  beforeEach(writePeriodRecords);

  context("모든 프로젝트의 7일을 고른 경우", () => {
    it("어긋난 작업이 있는 훅, 막기만 한 훅, 막지 않은 훅의 차례로 낸다", async () => {
      const list = await listOf(LAST_WEEK);

      expect(
        list.rows.map(({ id, kind, group }) => [id || kind, group]),
      ).toEqual([
        ["name-guard", "drifted"],
        ["scope-guard", "not-drifted"],
        ["old-guard", "no-block"],
        ["quiet-hook", "no-block"],
        ["hook-outside", null],
      ]);
      expect(list).toMatchObject({
        project: null,
        days: 7,
        lastDay: "2026-12-20",
        recordedFrom: {
          blocks: december(5, 0).toISOString(),
          violations: null,
        },
        noProjectBlocks: 1,
      });
    });

    it("훅의 칸을 두 프로젝트의 것을 더해 채운다", async () => {
      const list = await listOf(LAST_WEEK);

      expect(rowIn(list, "name-guard")).toMatchObject({
        drifted: { part: 1, whole: 2 },
        blocked: { value: 3 },
        againInSession: { value: 1 },
        sessions: { value: 2 },
        ran: { value: 4 },
        blockedRate: { part: 3, whole: 4 },
        blockedAt: [
          december(15, 0).toISOString(),
          december(15, 5).toISOString(),
          december(17, 0).toISOString(),
        ],
        byProject: [
          { project: SHOP, blocked: 2 },
          { project: NOTES, blocked: 1 },
        ],
        blockedEver: { value: 3 },
      });
      expect(rowIn(list, "old-guard")).toMatchObject({
        blocked: { value: 0 },
        ran: { value: 0 },
        blockedEver: { value: 1 },
      });
    });

    it("한 메시지에서 같이 막힌 셋은 한 번이다", async () => {
      expect(rowIn(await listOf(LAST_WEEK), "scope-guard")).toMatchObject({
        blocked: { value: 1 },
        drifted: { part: 0, whole: 2 },
      });
    });

    it("하네스 밖의 훅은 막은 때와 프로젝트를 내고 돈 횟수는 기록 없음이다", async () => {
      expect(rowIn(await listOf(LAST_WEEK), "hook-outside")).toMatchObject({
        blocked: { value: 1 },
        ran: { none: "no-record" },
        blockedAt: [december(17, 9).toISOString()],
        byProject: [{ project: NOTES, blocked: 1 }],
        drifted: null,
        blockedEver: null,
      });
    });

    it("다음 차례의 수를 또 막힘부터 내고, 더하면 모든 훅의 막은 횟수다", async () => {
      const list = await listOf(LAST_WEEK);

      expect(list.nextCounts).toEqual([
        { next: "blocked-again", blocked: 1 },
        { next: "success", blocked: 4 },
      ]);
      expect(blocksIn(list)).toBe(5);
    });
  });

  context("프로젝트를 고른 경우", () => {
    it("그 프로젝트에서 돈 훅만 내고, 두 프로젝트의 막음을 더하면 모든 프로젝트의 것과 같다", async () => {
      const shop = await listOf(`project=${SHOP}&${LAST_WEEK}`);
      const notes = await listOf(`project=${NOTES}&${LAST_WEEK}`);

      expect(namesIn(shop)).toEqual([
        "name-guard",
        "scope-guard",
        "old-guard",
        "quiet-hook",
        "hook-outside",
      ]);
      expect(namesIn(notes)).toEqual(["name-guard", "hook-outside"]);
      expect(rowIn(notes, "name-guard")).toMatchObject({
        group: "not-drifted",
        drifted: { part: 0, whole: 1 },
      });
      expect([shop.noProjectBlocks, notes.noProjectBlocks]).toEqual([0, 0]);
      expect(blocksIn(shop) + blocksIn(notes)).toBe(
        blocksIn(await listOf(LAST_WEEK)),
      );
    });

    it("모르는 프로젝트면 없다고 답한다", async () => {
      expect(await ask(`/api/rules?project=missing&${LAST_WEEK}`)).toEqual({
        status: 404,
        body: { error: "not-found" },
      });
    });
  });

  context("기간이 막음의 기록보다 앞인 경우", () => {
    it("0이 아니라 기록 없음이다", async () => {
      const list = await listOf("days=7&lastDay=2026-11-30");

      expect(rowIn(list, "name-guard")).toMatchObject({
        blocked: { none: "no-record" },
        ran: { none: "no-record" },
        drifted: { none: "no-record" },
      });
      expect(list.nextCounts).toEqual([]);
      expect(list.recordedFrom.blocks).toBe(december(5, 0).toISOString());
    });
  });

  context("기간의 길이만 고른 경우", () => {
    it.each([
      ["모든 프로젝트", "", "2026-12-17"],
      ["일찍 끝난 프로젝트", `&project=${SHOP}`, "2026-12-16"],
      ["늦게 끝난 프로젝트", `&project=${NOTES}`, "2026-12-17"],
    ])(
      "마지막 행동이 있는 날로 끝나는 기간을 낸다: %s",
      async (_, project, lastDay) => {
        const list = await listOf(`days=7${project}`);

        expect(list).toMatchObject({ days: 7, lastDay });
        expect(list).toEqual(
          await listOf(`days=7&lastDay=${lastDay}${project}`),
        );
      },
    );

    context("모르는 프로젝트인 경우", () => {
      it("없다고 답한다", async () => {
        expect(await ask("/api/rules?project=missing&days=7")).toEqual({
          status: 404,
          body: { error: "not-found" },
        });
      });
    });

    context("행동이 하나도 없는 경우", () => {
      it("오늘로 끝나는 기간을 낸다", async () => {
        rmSync(dirs.sessions, { recursive: true });
        mkdirSync(dirs.sessions);

        expect(await listOf("days=7")).toMatchObject({
          days: 7,
          lastDay: "2026-12-20",
        });
      });
    });

    context("세션 기록의 폴더를 읽지 못하는 경우", () => {
      it("오늘로 끝나는 기간의 훅의 줄을 낸다", async () => {
        rmSync(dirs.sessions, { recursive: true });
        const list = await listOf("days=7");

        expect(list.lastDay).toBe("2026-12-20");
        expect(rowIn(list, "name-guard")).toMatchObject({
          blocked: { value: 4 },
        });
      });
    });
  });

  context("기간을 고르지 않은 경우", () => {
    it("읽은 기록 전체를 센다", async () => {
      const list = await listOf(`project=${SHOP}`);

      expect(rowIn(list, "old-guard")).toMatchObject({
        group: "not-drifted",
        blocked: { value: 1 },
      });
    });
  });

  context("규칙 기록이 비었고 훅 기록에만 막음이 있는 경우", () => {
    it("훅 기록의 막음을 센다", async () => {
      rmSync(dirs.ruleLog, { recursive: true });
      const list = await listOf(LAST_WEEK);

      expect(rowIn(list, "name-guard")).toMatchObject({
        blocked: { value: 3 },
        drifted: { part: 1, whole: 2 },
      });
    });
  });

  context("세션 기록의 폴더를 읽지 못하는 경우", () => {
    it("프로젝트를 가를 수 없으니 거절을 모두 세고, 어긋난 작업은 기록 없음이다", async () => {
      rmSync(dirs.sessions, { recursive: true });
      const list = await listOf(LAST_WEEK);

      expect(list.noProjectBlocks).toBe(0);
      expect(rowIn(list, "name-guard")).toMatchObject({
        blocked: { value: 4 },
        drifted: { none: "no-record" },
      });
    });
  });

  describe("글 규칙의 줄", () => {
    const TREE = "sample-shop-tree";
    const judge = (
      session: string | undefined,
      branch: string,
      at: Date,
      results: Record<string, JudgeLine["result"]>,
    ) =>
      Object.entries(results).map(([rule, result]) =>
        judgeLine({
          t: at.toISOString(),
          repo: "somewhere",
          session,
          branch,
          call: `agent-${at.getTime()}`,
          rule,
          result,
        }),
      );
    const writeRuleRecords = () => {
      rmSync(dirs.ruleLog, { recursive: true });
      rmSync(dirs.hookLog, { recursive: true });
      rmSync(dirs.sessions, { recursive: true });
      const ranOnce = (
        repo: string,
        session: string,
        branch: string,
        day: number,
      ) =>
        sessionOf(repo, session, branch, [
          { calls: [session], at: december(day, 0), ranHooks: ["quiet-hook"] },
        ]);
      const parts = [
        ranOnce(SHOP, "shop-old", "feature/a", 5),
        ranOnce(SHOP, "shop-a", "feature/a", 15),
        ranOnce(SHOP, "shop-b", "feature/b", 16),
        ranOnce(TREE, "shop-tree", "feature/tree", 16),
        ranOnce(NOTES, "notes-a", "feature/a", 17),
      ];
      const inTwoPlaces = judge("shop-a", "feature/a", december(15, 20), {
        "rule-both": "어김",
      });
      dirs = writeRecords(dir, {
        ruleLog: [
          ...judge("shop-old", "feature/a", december(5, 20), {
            "rule-both": "지킴",
          }),
          ...inTwoPlaces,
          ...inTwoPlaces,
          ...judge("shop-b", "feature/b", december(16, 20), {
            "rule-both": "지킴",
            "rule-shop": "해당없음",
          }),
          ...judge("notes-a", "feature/a", december(17, 20), {
            "rule-both": "어김",
            "rule-notes": "지킴",
          }),
          ...judge(undefined, "feature/a", december(16, 30), {
            "rule-both": "어김",
          }),
          ...judge("sess-gone", "feature/a", december(16, 40), {
            "rule-both": "어김",
            "rule-notes": "지킴",
          }),
        ],
        hookLog: parts.flatMap(({ hookLog }) => hookLog),
        sessions: parts.flatMap(({ sessions }) => sessions),
        repos: [
          {
            repo: SHOP,
            ruleFiles: [
              {
                name: "a.md",
                text: ruleFile([
                  { id: "rule-both", strength: "must" },
                  { id: "rule-shop", strength: "recommended" },
                ]),
              },
              {
                name: "b.md",
                text: ruleFile([{ id: "rule-quiet", strength: "must" }]),
              },
            ],
          },
          {
            repo: TREE,
            ruleFiles: [
              {
                name: "tree.md",
                text: ruleFile([
                  { id: "rule-both", strength: "must" },
                  { id: "rule-tree", strength: "must" },
                ]),
              },
            ],
          },
          {
            repo: NOTES,
            ruleFiles: [
              {
                name: "a.md",
                text: ruleFile([
                  { id: "rule-both", strength: "must" },
                  { id: "rule-notes", strength: "must" },
                ]),
              },
            ],
          },
        ],
      });
      writeFileSync(
        join(dirs.repos, TREE, ".git"),
        `gitdir: ${join(dirs.repos, SHOP, ".git", "worktrees", TREE)}\n`,
      );
    };
    const rulesIn = ({ rows }: RulesResponse) =>
      rows.filter(({ kind }) => kind === "rule");
    const ruleIdsIn = (list: RulesResponse) =>
      rulesIn(list).map(({ id }) => id);
    const violationsIn = (list: RulesResponse) =>
      rulesIn(list).reduce(
        (sum, { judgments }) =>
          sum + (judgments && "violated" in judgments ? judgments.violated : 0),
        0,
      );

    beforeEach(writeRuleRecords);

    context("모든 프로젝트의 7일을 고른 경우", () => {
      it("위반이 있는 것, 지킴만 있는 것, 걸린 적 없는 것, 판정이 없는 것의 차례로 낸다", async () => {
        const list = await listOf(LAST_WEEK);

        expect(rulesIn(list).map(({ id, group }) => [id, group])).toEqual([
          ["rule-both", "violated"],
          ["rule-notes", "kept"],
          ["rule-shop", "never-hit"],
          ["rule-quiet", "not-judged"],
        ]);
      });

      it("규칙의 칸을 기간 안의 판정으로 두 프로젝트의 것을 더해 채운다", async () => {
        const list = await listOf(LAST_WEEK);

        expect(rowIn(list, "rule-both")).toMatchObject({
          judgments: { violated: 2, kept: 1, notApplicable: 0, unknown: 0 },
          violationRate: { part: 2, whole: 3 },
          drifted: { part: 2, whole: 3 },
          violatedAt: [
            december(15, 20).toISOString(),
            december(17, 20).toISOString(),
          ],
          judgedAt: [
            december(15, 20).toISOString(),
            december(16, 20).toISOString(),
            december(17, 20).toISOString(),
          ],
          judgedEver: { value: 4 },
          files: ["a.md"],
        });
        expect(rowIn(list, "rule-quiet")).toMatchObject({
          judgments: { none: "no-record" },
          drifted: { part: 0, whole: 0 },
          judgedEver: { value: 0 },
          files: ["b.md"],
        });
      });

      it("프로젝트를 모르는 위반은 줄에 넣지 않고 따로 센다", async () => {
        const list = await listOf(LAST_WEEK);

        expect(violationsIn(list)).toBe(2);
        expect(list.noProjectViolations).toBe(2);
      });

      it("꼭 지킬 규칙과 권함의 합도 같은 범위로 센다", async () => {
        expect((await listOf(LAST_WEEK)).judgments).toEqual({
          must: { violated: 2, kept: 2, notApplicable: 0, unknown: 0 },
          recommended: { violated: 0, kept: 0, notApplicable: 1, unknown: 0 },
        });
      });

      it("판정 기록이 시작된 때를 내고 폴더의 경로는 내지 않는다", async () => {
        const list = await listOf(LAST_WEEK);

        expect(list.recordedFrom.violations).toBe(
          december(5, 20).toISOString(),
        );
        expect(JSON.stringify(list)).not.toContain(dir);
      });
    });

    context("프로젝트를 고른 경우", () => {
      it("그 프로젝트의 규칙만 내고, 두 프로젝트의 위반을 더하면 모든 프로젝트의 것과 같다", async () => {
        const shop = await listOf(`project=${SHOP}&${LAST_WEEK}`);
        const notes = await listOf(`project=${NOTES}&${LAST_WEEK}`);

        expect(ruleIdsIn(shop)).toEqual([
          "rule-both",
          "rule-shop",
          "rule-quiet",
        ]);
        expect(ruleIdsIn(notes)).toEqual(["rule-both", "rule-notes"]);
        expect(rowIn(shop, "rule-both")).toMatchObject({
          judgments: { violated: 1, kept: 1 },
          drifted: { part: 1, whole: 2 },
          judgedEver: { value: 3 },
        });
        expect(violationsIn(shop) + violationsIn(notes)).toBe(
          violationsIn(await listOf(LAST_WEEK)),
        );
      });

      it("합과 기록의 시작도 그 프로젝트의 것이고, 프로젝트를 모르는 위반은 0이다", async () => {
        const notes = await listOf(`project=${NOTES}&${LAST_WEEK}`);

        expect(notes.judgments).toEqual({
          must: { violated: 1, kept: 1, notApplicable: 0, unknown: 0 },
          recommended: { none: "no-record" },
        });
        expect(notes.recordedFrom.violations).toBe(
          december(17, 20).toISOString(),
        );
        expect(notes.noProjectViolations).toBe(0);
      });
    });

    context(
      "규칙 파일에서 지운 규칙 둘의 판정이 기간 안과 밖에 하나씩 있는 경우",
      () => {
        it.each([`project=${SHOP}&${LAST_WEEK}`, LAST_WEEK])(
          "기간 안에서 판정한 규칙만 줄을 낸다: %s",
          async (query) => {
            appendFileSync(
              join(dirs.ruleLog, "2026-12.jsonl"),
              [
                ...judge("shop-old", "feature/a", december(5, 40), {
                  "rule-gone-before": "어김",
                }),
                ...judge("shop-a", "feature/a", december(15, 40), {
                  "rule-gone-within": "지킴",
                }),
              ]
                .map((line) => `${line}\n`)
                .join(""),
            );
            const list = await listOf(query);

            expect(rowIn(list, "rule-gone-within")).toMatchObject({
              group: "kept",
              strength: null,
              files: [],
            });
            expect(rowIn(list, "rule-gone-before")).toBeUndefined();
          },
        );
      },
    );

    context("본 클론에 규칙 폴더가 없고 다른 작업 폴더에는 있는 경우", () => {
      it("그 작업 폴더의 규칙을 낸다", async () => {
        rmSync(join(dirs.repos, SHOP, ".claude"), { recursive: true });
        const shop = await listOf(`project=${SHOP}&${LAST_WEEK}`);

        expect(ruleIdsIn(shop)).toContain("rule-tree");
        expect(rowIn(shop, "rule-both")?.files).toEqual(["tree.md"]);
      });
    });

    context("작업 폴더에서만 일한 프로젝트인 경우", () => {
      it("본 클론의 규칙 파일을 쓴다", async () => {
        for (const session of ["shop-old", "shop-a", "shop-b"]) {
          rmSync(join(dirs.sessions, SHOP, `${session}.jsonl`));
        }
        const list = await listOf(`project=${SHOP}&${LAST_WEEK}`);

        expect(ruleIdsIn(list).toSorted()).toEqual([
          "rule-both",
          "rule-quiet",
          "rule-shop",
        ]);
      });
    });

    context("기간이 판정의 기록보다 앞인 경우", () => {
      it("기록이 시작한 때를 낸다", async () => {
        const list = await listOf("days=7&lastDay=2026-11-30");

        expect(list.recordedFrom.violations).toBe(
          december(5, 20).toISOString(),
        );
      });
    });

    context("판정 기록이 없는 경우", () => {
      it("규칙의 줄은 내고 시작한 때는 비운다", async () => {
        rmSync(dirs.ruleLog, { recursive: true });
        const list = await listOf(LAST_WEEK);

        expect(list.recordedFrom.violations).toBeNull();
        expect(rowIn(list, "rule-both")).toMatchObject({
          group: "not-judged",
          judgedEver: { none: "no-record" },
        });
      });
    });

    context("세션 기록의 폴더를 읽지 못하는 경우", () => {
      it("기간 안의 판정을 모두 세고 어긋난 브랜치는 기록 없음이다", async () => {
        rmSync(dirs.sessions, { recursive: true });
        const list = await listOf(LAST_WEEK);

        expect(list.noProjectViolations).toBe(0);
        expect(rowIn(list, "rule-both")).toMatchObject({
          judgments: { violated: 4, kept: 1, notApplicable: 0, unknown: 0 },
          drifted: { none: "no-record" },
          judgedEver: { value: 6 },
        });
      });
    });

    describe("글 규칙의 상세", () => {
      const readDetail = async (id: string, query = LAST_WEEK) => {
        const { handle, readAhead } = playbackWith();
        await readAhead();

        return ask(`/api/rules/rule/${id}?${query}`, handle);
      };
      const detailOf = async (id: string, query = LAST_WEEK) =>
        (await readDetail(id, query)).body as RuleDetailResponse;
      const addLines = (lines: string[]) => {
        appendFileSync(
          join(dirs.ruleLog, "2026-12.jsonl"),
          lines.map((line) => `${line}\n`).join(""),
        );
      };
      const violatedIn = (places: string[], at = december(18, 0)) =>
        places.map((where) =>
          judgeLine({
            t: at.toISOString(),
            repo: NOTES,
            session: "notes-a",
            branch: "feature/a",
            call: "agent-places",
            rule: "rule-notes",
            result: "어김",
            where,
          }),
        );

      it("판정마다 때와 결과, 프로젝트와 작업과 브랜치를 새것부터 낸다", async () => {
        const { verdicts } = await detailOf("rule-both");
        const inBranch = (name: string) => ({
          key: `b:${name}`,
          name,
          track: null,
        });

        expect(verdicts).toEqual([
          {
            at: december(17, 20).toISOString(),
            call: `agent-${december(17, 20).getTime()}`,
            result: "violated",
            project: NOTES,
            work: inBranch("feature/a"),
            branch: "feature/a",
            places: ["sample.ts:1"],
          },
          {
            at: december(16, 20).toISOString(),
            call: `agent-${december(16, 20).getTime()}`,
            result: "kept",
            project: SHOP,
            work: inBranch("feature/b"),
            branch: "feature/b",
            places: [],
          },
          {
            at: december(15, 20).toISOString(),
            call: `agent-${december(15, 20).getTime()}`,
            result: "violated",
            project: SHOP,
            work: inBranch("feature/a"),
            branch: "feature/a",
            places: ["sample.ts:1"],
          },
        ] satisfies RuleVerdict[]);
      });

      it("줄은 목록의 것과 같다", async () => {
        const { row } = await detailOf("rule-both");

        expect(row).toEqual(
          rowIn(await listOf(LAST_WEEK), "rule-both") as typeof row,
        );
      });

      it("프로젝트마다의 판정을 내고, 위반의 합은 줄의 위반과 같다", async () => {
        const { row, ruleProjects } = await detailOf("rule-both");

        expect(ruleProjects).toEqual([
          {
            project: NOTES,
            judgments: { violated: 1, kept: 0, notApplicable: 0, unknown: 0 },
            drifted: { part: 1, whole: 1 },
            file: "a.md",
            text: "만든 규칙의 글이다",
          },
          {
            project: SHOP,
            judgments: { violated: 1, kept: 1, notApplicable: 0, unknown: 0 },
            drifted: { part: 1, whole: 2 },
            file: "a.md",
            text: "만든 규칙의 글이다",
          },
        ]);
        expect(row.judgments).toMatchObject({ violated: 2 });
      });

      it("판정이 없는 규칙도 규칙이 있는 프로젝트를 낸다", async () => {
        const { verdicts, ruleProjects } = await detailOf("rule-quiet");

        expect(verdicts).toEqual([]);
        expect(ruleProjects).toEqual([
          {
            project: SHOP,
            judgments: { none: "no-record" },
            drifted: { part: 0, whole: 0 },
            file: "b.md",
            text: "만든 규칙의 글이다",
          },
        ]);
      });

      context("한 번 부른 판정에서 여러 자리를 어긴 경우", () => {
        it("판정은 하나이고 자리는 기록의 차례로 한 번씩 낸다", async () => {
          addLines(violatedIn(["b.ts:2", "a.ts:1", "b.ts:2", ""]));
          const { row, verdicts } = await detailOf("rule-notes");

          expect(
            verdicts?.map(({ result, places }) => [result, places]),
          ).toEqual([
            ["violated", ["b.ts:2", "a.ts:1"]],
            ["kept", []],
          ]);
          expect(row.judgments).toMatchObject({ violated: 1, kept: 1 });
        });
      });

      context("프로젝트는 알고 작업은 모르는 판정인 경우", () => {
        it("판정과 브랜치를 내고 작업은 비운다", async () => {
          addLines([
            judgeLine({
              t: december(18, 0).toISOString(),
              repo: NOTES,
              session: undefined,
              branch: "feature/gone",
              call: "agent-gone",
              rule: "rule-notes",
              result: "지킴",
            }),
          ]);
          const { verdicts } = await detailOf("rule-notes");

          expect(verdicts?.[0]).toMatchObject({
            project: NOTES,
            work: null,
            branch: "feature/gone",
          });
          expect(verdicts).toHaveLength(2);
        });
      });

      context("갈래 브랜치에서 판정한 경우", () => {
        it("판정의 브랜치를 센 이름인 앞 이름으로 낸다", async () => {
          addLines(
            judge("notes-a", "feature/a--be", december(18, 0), {
              "rule-notes": "어김",
            }),
          );
          const { row, verdicts } = await detailOf("rule-notes");

          expect(row.drifted).toEqual({ part: 1, whole: 1 });
          expect(verdicts?.[0]?.branch).toBe("feature/a");
        });
      });

      context("기준 브랜치의 위반과 브랜치를 모르는 위반이 있는 경우", () => {
        it("위반으로 세고 어긋난 브랜치에서는 빼며 빠진 수를 낸다", async () => {
          addLines(
            ["main", undefined].map((branch, nth) =>
              judgeLine({
                t: december(18, nth).toISOString(),
                repo: NOTES,
                session: "notes-a",
                branch,
                call: `agent-out-${nth}`,
                rule: "rule-notes",
                result: "어김",
              }),
            ),
          );
          const { row, ruleProjects, verdicts, leftOutOfDrift } =
            await detailOf("rule-notes");

          expect(row).toMatchObject({
            judgments: { violated: 2, kept: 1 },
            drifted: { part: 0, whole: 1 },
          });
          expect(ruleProjects?.[0]?.drifted).toEqual({ part: 0, whole: 1 });
          expect(leftOutOfDrift).toBe(2);
          expect(verdicts?.map(({ branch }) => branch)).toEqual([
            null,
            "main",
            "feature/a",
          ]);
        });
      });

      context("기간 안과 밖에서 다른 규칙과 같이 어긋난 경우", () => {
        it("기간 안에서 같이 어긴 규칙만 낸다", async () => {
          addLines([
            ...judge("shop-a", "feature/a", december(15, 40), {
              "rule-both": "어김",
              "rule-quiet": "어김",
            }),
            ...judge("shop-old", "feature/a", december(5, 40), {
              "rule-both": "어김",
              "rule-shop": "어김",
            }),
          ]);

          expect((await detailOf("rule-both")).pairs).toEqual([
            { id: "rule-quiet", together: 1 },
          ]);
        });
      });

      context("프로젝트를 고른 경우", () => {
        it("그 프로젝트의 판정만 낸다", async () => {
          const { row, verdicts, ruleProjects } = await detailOf(
            "rule-both",
            `project=${SHOP}&${LAST_WEEK}`,
          );

          expect(verdicts?.map(({ project }) => project)).toEqual([SHOP, SHOP]);
          expect(ruleProjects?.map(({ project }) => project)).toEqual([SHOP]);
          expect(row.judgments).toMatchObject({ violated: 1, kept: 1 });
        });

        context("그 프로젝트에 없는 규칙인 경우", () => {
          it("없다고 답한다", async () => {
            expect(
              await readDetail("rule-notes", `project=${SHOP}&${LAST_WEEK}`),
            ).toEqual({ status: 404, body: { error: "not-found" } });
          });
        });
      });

      context("세션 기록의 폴더를 읽지 못하는 경우", () => {
        it("판정은 내고 프로젝트와 작업은 비운다", async () => {
          rmSync(dirs.sessions, { recursive: true });
          const { row, verdicts, ruleProjects, leftOutOfDrift } =
            await detailOf("rule-both");

          expect(verdicts).toHaveLength(5);
          expect(
            verdicts?.every(
              ({ project, work }) => project === null && work === null,
            ),
          ).toBe(true);
          expect(ruleProjects).toEqual([]);
          expect(leftOutOfDrift).toBeNull();
          expect(row.judgments).toMatchObject({ violated: 4, kept: 1 });
        });
      });
    });
  });

  describe("훅의 상세", () => {
    const readDetail = async (path: string) => {
      const { handle, readAhead } = playbackWith();
      await readAhead();

      return ask(path, handle);
    };
    const detailOf = async (path: string) =>
      (await readDetail(`/api/rules/${path}`)).body as RuleDetailResponse;
    const addSession = (part: ReturnType<typeof sessionOf>) => {
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        part.ruleLog.map((line) => `${line}\n`).join(""),
      );
      for (const { project, session, lines } of part.sessions) {
        writeFileSync(
          join(dirs.sessions, project, `${session}.jsonl`),
          lines.map((line) => `${line}\n`).join(""),
        );
      }
    };

    it("고른 기간의 장면을 프로젝트 · 작업과 같이 새것부터 내고, 줄은 목록의 것과 같다", async () => {
      const body = await detailOf(`hook/name-guard?${LAST_WEEK}`);

      expect(
        body.scenes.map(({ call, project, work, nth, next, nextPattern }) => ({
          call,
          project,
          work: work?.name,
          nth,
          next,
          nextPattern,
        })),
      ).toEqual([
        {
          call: "n1",
          project: NOTES,
          work: "feature/a",
          nth: 1,
          next: "success",
          nextPattern: null,
        },
        {
          call: "a2",
          project: SHOP,
          work: "feature/a",
          nth: 2,
          next: "success",
          nextPattern: null,
        },
        {
          call: "a1",
          project: SHOP,
          work: "feature/a",
          nth: 1,
          next: "blocked-again",
          nextPattern: "pattern-a",
        },
      ]);
      expect(body.row).toEqual(
        rowIn(await listOf(LAST_WEEK), "name-guard") as typeof body.row,
      );
      expect(body.nextCounts).toEqual([
        { next: "blocked-again", blocked: 1 },
        { next: "success", blocked: 2 },
      ]);
      expect(body.patterns).toEqual([{ pattern: "pattern-a", blocked: 3 }]);
    });

    it("프로젝트마다의 막음과 어긋난 작업을 막음이 많은 것부터 낸다", async () => {
      const { byProject } = await detailOf(`hook/name-guard?${LAST_WEEK}`);

      expect(byProject).toEqual([
        { project: SHOP, blocked: 2, drifted: { part: 1, whole: 1 } },
        { project: NOTES, blocked: 1, drifted: { part: 0, whole: 1 } },
      ]);
    });

    it("돌기만 한 프로젝트도 막음 0으로 낸다", async () => {
      const { scenes, byProject } = await detailOf(
        `hook/quiet-hook?${LAST_WEEK}`,
      );

      expect(scenes).toEqual([]);
      expect(byProject).toEqual([
        { project: SHOP, blocked: 0, drifted: { part: 0, whole: 1 } },
      ]);
    });

    it("한 메시지에서 같이 막힌 호출은 장면이 저마다 있고 막음은 한 번이다", async () => {
      const { row, scenes } = await detailOf(`hook/scope-guard?${LAST_WEEK}`);

      expect(row.blocked).toEqual({ value: 1 });
      expect(scenes.map(({ together, nth }) => [together, nth])).toEqual([
        [3, 1],
        [3, 1],
        [3, 1],
      ]);
    });

    it("고른 프로젝트의 것만 내고, 그 프로젝트에 없던 훅은 없다고 답한다", async () => {
      const { scenes, byProject } = await detailOf(
        `hook/name-guard?project=${NOTES}&${LAST_WEEK}`,
      );

      expect(scenes.map(({ call }) => call)).toEqual(["n1"]);
      expect(byProject).toEqual([
        { project: NOTES, blocked: 1, drifted: { part: 0, whole: 1 } },
      ]);
      expect(
        await readDetail(
          `/api/rules/hook/old-guard?project=${NOTES}&${LAST_WEEK}`,
        ),
      ).toEqual({ status: 404, body: { error: "not-found" } });
    });

    it("「하네스 밖의 훅」은 장면만 내고, 가를 수 없는 수는 비운다", async () => {
      const body = await detailOf(`hook-outside?${LAST_WEEK}`);

      expect(body).toMatchObject({
        row: { kind: "hook-outside", blocked: { value: 1 } },
        byProject: null,
        patterns: null,
        nextCounts: null,
      });
      expect(body.scenes).toMatchObject([
        {
          call: "n3",
          repo: NOTES,
          project: NOTES,
          tool: "Bash",
          targetName: null,
          ruleValue: "",
          pattern: "",
          next: "success",
        },
      ]);
    });

    it("거절 줄이 없는 장면도 펼친 글을 낸다", async () => {
      const { status, body } = await readDetail("/api/scenes/n3/source");

      expect(status).toBe(200);
      expect(body).toMatchObject({
        call: "n3",
        blocked: { kind: "command" },
        next: { kind: "command" },
        results: [{ ruleValue: "", next: "success", nextPattern: null }],
      });
    });

    context("부른 번호가 없는 거절 줄과 1초 뒤의 막힌 결과가 있는 경우", () => {
      beforeEach(() => {
        const linked = sessionOf(NOTES, "notes-b", "feature/b", [
          {
            calls: ["linked"],
            at: december(18, 0),
            refusedWith:
              "PreToolUse:Bash hook error: [sample-command]: [name-guard] 예시",
          },
          { calls: ["after-linked"], at: december(18, 5) },
        ]);
        addSession({
          ...linked,
          ruleLog: [
            denyLine({
              t: new Date(december(18, 0).getTime() - 1000).toISOString(),
              repo: NOTES,
              session: "notes-b",
              call: undefined,
              hook: undefined,
              rule: "lone-pattern",
            }),
          ],
        });
      });

      it("결과로 훅을 알아내고 그 행동의 다음 차례를 낸다", async () => {
        const { row, scenes } = await detailOf(`hook/name-guard?${LAST_WEEK}`);

        expect(row.blocked).toEqual({ value: 4 });
        expect(scenes[0]).toMatchObject({
          call: "linked",
          ruleValue: "lone-pattern",
          pattern: "lone-pattern",
          next: "success",
        });
        expect(namesIn(await listOf(LAST_WEEK))).not.toContain("hook-unknown");
      });

      it("그 장면을 펼친 글도 낸다", async () => {
        const { status, body } = await readDetail("/api/scenes/linked/source");

        expect(status).toBe(200);
        expect(body).toMatchObject({
          results: [{ ruleValue: "lone-pattern", next: "success" }],
        });
      });
    });

    context("긴 경로의 파일을 고치다 막히고 셸 명령도 막힌 경우", () => {
      it("파일은 끝 이름만, 셸은 도구 이름만 내고 원문은 답에 없다", async () => {
        const cwd = join(dir, "repos", NOTES);
        const line = {
          sessionId: "notes-c",
          cwd,
          gitBranch: "feature/c",
        };
        const calls = [
          {
            call: "edited",
            tool: "Edit",
            input: { file_path: "/secret-folder/deep/cart.ts" },
            at: december(18, 0),
          },
          {
            call: "shell",
            tool: "Bash",
            input: { command: "sample-secret-command --all" },
            at: december(18, 1),
          },
        ];
        addSession({
          hookLog: [],
          ruleLog: calls.map(({ call, tool, at }) =>
            denyLine({
              t: at.toISOString(),
              repo: NOTES,
              session: "notes-c",
              call,
              tool,
              hook: "path-guard",
              rule: "path-guard/pattern-a",
            }),
          ),
          sessions: [
            {
              project: NOTES,
              session: "notes-c",
              lines: calls.flatMap(({ at, ...used }) => [
                toolUse({
                  ...line,
                  ...used,
                  message: `msg_${used.call}`,
                  timestamp: at.toISOString(),
                }),
                toolResult({
                  ...line,
                  call: used.call,
                  failed: true,
                  timestamp: at.toISOString(),
                }),
              ]),
            },
          ],
        });
        const body = await detailOf(`hook/path-guard?${LAST_WEEK}`);

        expect(
          body.scenes.map(({ tool, targetName }) => [tool, targetName]),
        ).toEqual([
          ["Bash", null],
          ["Edit", "cart.ts"],
        ]);
        expect(JSON.stringify(body)).not.toMatch(/secret/);
      });
    });
  });
});

describe("상세 경로", () => {
  it("훅의 장면과 상세마다의 막은 수를 낸다", async () => {
    const body = await detail("hook/repeat-guard");

    expect(body.row.againInSession).toEqual({ value: 1 });
    expect(body.scenes.map(({ call, next }) => [call, next])).toEqual([
      ["toolu_sess-0001_2_1", "success"],
      ["toolu_sess-0001_1_1", "blocked-again"],
    ]);
    expect(body.patterns).toEqual([{ pattern: "pattern-a", blocked: 2 }]);
    expect(body).toMatchObject({
      byProject: [
        {
          project: "sample-repo",
          blocked: 2,
          drifted: { part: 1, whole: 1 },
        },
      ],
      row: { judgments: null, violationRate: null },
      verdicts: null,
      ruleProjects: null,
      leftOutOfDrift: null,
      pairs: [],
      fixedAt: "unknown",
    });
  });

  context("거절 줄의 레포 이름이 작업 폴더의 것과 다른 경우", () => {
    it("장면에 작업 폴더의 레포 이름을 낸다", async () => {
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        `${denyLine({ session: "sess-0001", repo: "other-name", hook: "renamed-guard", rule: "renamed-guard/pattern-a" })}\n`,
      );
      const { scenes } = await detail("hook/renamed-guard");

      expect(scenes.map(({ repo }) => repo)).toEqual(["sample-repo"]);
    });
  });

  it("훅 이름 키가 없는 거절 줄의 상세 없음과 두 상세를 저마다 센다", async () => {
    const { row, patterns } = await detail("hook/detail-guard");

    expect(row.blocked).toEqual({ value: 3 });
    expect(patterns).toEqual([
      { pattern: "", blocked: 1 },
      { pattern: "pattern-a", blocked: 1 },
      { pattern: "pattern-b", blocked: 1 },
    ]);
  });

  it("훅 이름뿐인 규칙 값의 장면은 막은 패턴을 비워 낸다", async () => {
    const { scenes } = await detail("hook/bare-guard");

    expect(
      Object.fromEntries(
        scenes.map(({ ruleValue, pattern }) => [ruleValue, pattern]),
      ),
    ).toEqual({ "bare-guard/pattern-a": "pattern-a", "bare-guard": "" });
  });

  it("다른 훅에 같이 막힌 호출과 성공한 호출을 같이 낸 호출로 센다", async () => {
    const { scenes } = await detail("hook/beside-guard");

    expect(scenes).toHaveLength(1);
    expect(scenes[0]).toMatchObject({
      together: 1,
      alongside: 2,
      next: "failure",
    });
  });

  it("서브에이전트에서 막힌 장면의 다음 행동을 그 서브에이전트의 기록에서 찾고 한 세션으로 센다", async () => {
    const { row, scenes } = await detail("hook/subagent-guard");

    expect(row).toMatchObject({
      blocked: { value: 2 },
      againInSession: { value: 1 },
      sessions: { value: 1 },
    });
    expect(
      scenes
        .map(({ call, together, alongside, next }) => ({
          call,
          together,
          alongside,
          next,
        }))
        .sort((a, b) => ((a.call ?? "") < (b.call ?? "") ? -1 : 1)),
    ).toEqual([
      {
        call: "toolu_sess-0010_1_1",
        together: 1,
        alongside: 0,
        next: "success",
      },
      {
        call: "toolu_sess-0010_a1_1",
        together: 2,
        alongside: 0,
        next: "failure",
      },
      {
        call: "toolu_sess-0010_a1_2",
        together: 2,
        alongside: 0,
        next: "failure",
      },
    ]);
  });

  context(
    "같이 막힌 호출과 세션 번호가 없는 거절과 시험의 거절이 섞인 경우",
    () => {
      it("프로젝트를 모르는 거절을 뺀 직후 결과마다의 수를 더하면 막은 횟수와 같다", async () => {
        const TEMP_ROOT = "/sample-temp";
        const writeSession = (sessionId: string, lines: string[]) => {
          writeFileSync(
            join(dirs.sessions, "sample-repo", `${sessionId}.jsonl`),
            lines.map((line) => `${line}\n`).join(""),
          );
        };
        const use = (sessionId: string, call: string, message: string) =>
          toolUse({ sessionId, cwd: sampleRepo(), call, message });
        const end = (sessionId: string, call: string, failed: boolean) =>
          toolResult({ sessionId, cwd: sampleRepo(), call, failed });

        writeSession("sess-together", [
          use("sess-together", "together-a", "msg_1"),
          use("sess-together", "together-b", "msg_1"),
          end("sess-together", "together-a", true),
          end("sess-together", "together-b", true),
          use("sess-together", "next", "msg_2"),
          end("sess-together", "next", false),
        ]);
        writeSession("sess-alone", [
          use("sess-alone", "alone", "msg_1"),
          end("sess-alone", "alone", true),
        ]);
        writeSession("sess-trial", [
          toolUse({
            sessionId: "sess-trial",
            call: "trial",
            cwd: `${TEMP_ROOT}/work`,
          }),
          end("sess-trial", "trial", true),
        ]);
        appendFileSync(
          join(dirs.ruleLog, "2026-12.jsonl"),
          [
            { session: "sess-together", call: "together-a" },
            { session: "sess-together", call: "together-b" },
            { session: "sess-alone", call: "alone" },
            { session: undefined, call: "no-session" },
            { session: "sess-trial", call: "trial" },
          ]
            .map(
              (over) =>
                `${denyLine({ ...over, hook: "counted-guard", rule: "counted-guard/pattern-a" })}\n`,
            )
            .join(""),
        );

        const { row, nextCounts } = await detail(
          "hook/counted-guard",
          handlerWith([TEMP_ROOT]),
        );

        expect(row).toMatchObject({
          blocked: { value: 2 },
          test: { blocked: 1 },
        });
        expect(nextCounts).toEqual([
          { next: "success", blocked: 1 },
          { next: "none", blocked: 1 },
        ]);
      });
    },
  );

  it("글 규칙의 판정과 위반율을 낸다", async () => {
    expect(await detail("rule/sample-mixed")).toMatchObject({
      scenes: [],
      row: {
        judgments: { violated: 1, kept: 1, notApplicable: 0, unknown: 0 },
        violationRate: { part: 1, whole: 2 },
      },
      patterns: null,
      nextCounts: null,
      fixedAt: "unknown",
    });
  });

  it("어느 훅인지 모르는 줄의 장면을 규칙 값과 같이 낸다", async () => {
    const { row, scenes, nextCounts } = await detail("hook-unknown");

    expect(nextCounts).toBeNull();
    expect(row).toMatchObject({ kind: "hook-unknown", blocked: { value: 5 } });
    expect(scenes.map(({ ruleValue }) => ruleValue).sort()).toEqual([
      "lone-pattern-a",
      "lone-pattern-a",
      "lone-pattern-a",
      "lone-pattern-b",
      "lone-pattern-b",
    ]);
  });
});
