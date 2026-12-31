import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  denyLine,
  type RecordDirs,
  sampleRecords,
  toolResult,
  toolUse,
  writeRecords,
} from "../fixtures/records.ts";
import type { RuleDetailResponse, RulesResponse } from "./contract.ts";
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
  it("훅과 글 규칙을 상태의 차례로 놓고 어느 훅인지 모르는 줄을 맨 아래에 둔다", async () => {
    const { rows, judgments, measured } = await rules();

    expect(rows.map(({ id, status: key }) => [id, key])).toEqual([
      ["detail-guard", "awaiting-judgment"],
      ["bare-guard", "awaiting-judgment"],
      ["repeat-guard", "awaiting-judgment"],
      ["subagent-guard", "awaiting-judgment"],
      ["beside-guard", "awaiting-judgment"],
      ["other-guard", "awaiting-judgment"],
      ["together-guard", "awaiting-judgment"],
      ["passing-hook", "never-hit"],
      ["sample-kept", "never-hit"],
      ["skipping-hook", "nothing-to-see"],
      ["sample-no-record", "no-record"],
      ["sample-mixed", "watching"],
      ["", null],
      ["", null],
    ]);
    expect(rows.slice(-2).map(({ kind }) => kind)).toEqual([
      "hook-outside",
      "hook-unknown",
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
        toolUse({ sessionId: "sess-own", call, message }),
        toolResult({
          sessionId: "sess-own",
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
        const playback = playbackWith(["/work"]);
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
      const { rows, judgments } = await rules(handlerWith([dir]));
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
      byRepo: [{ repo: "sample-repo", blocked: { value: 2 }, judgments: null }],
      row: { judgments: null, violationRate: null },
      violationRateByWork: null,
      pairs: [],
      fixedAt: "unknown",
    });
  });

  context("거절 줄의 레포 이름이 작업 폴더의 것과 다른 경우", () => {
    it("장면과 레포마다의 수에 같은 이름을 낸다", async () => {
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        `${denyLine({ session: "sess-0001", repo: "other-name", hook: "renamed-guard", rule: "renamed-guard/pattern-a" })}\n`,
      );
      const { scenes, byRepo } = await detail("hook/renamed-guard");

      expect(scenes.map(({ repo }) => repo)).toEqual(["sample-repo"]);
      expect(byRepo.map(({ repo }) => repo)).toEqual(["sample-repo"]);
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
      it("직후 결과마다의 수를 더하면 막은 횟수와 같다", async () => {
        const TEMP_ROOT = "/sample-temp";
        const writeSession = (sessionId: string, lines: string[]) => {
          writeFileSync(
            join(dirs.sessions, "sample-repo", `${sessionId}.jsonl`),
            lines.map((line) => `${line}\n`).join(""),
          );
        };
        const use = (sessionId: string, call: string, message: string) =>
          toolUse({ sessionId, call, message });
        const end = (sessionId: string, call: string, failed: boolean) =>
          toolResult({ sessionId, call, failed });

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
          blocked: { value: 3 },
          test: { blocked: 1 },
        });
        expect(nextCounts).toEqual([
          { next: "success", blocked: 1 },
          { next: "none", blocked: 1 },
          { next: "no-record", blocked: 1 },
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
      violationRateByWork: { part: 1, whole: 1 },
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
