import { describe, expect, it } from "bun:test";
import {
  callEvent,
  december,
  denyOf,
  isoOf,
  mainFile,
  passed,
  refused,
  resultEvent,
  SAMPLE_HOOK,
  typedEvent,
  violationOf,
} from "../../fixtures/session-events.ts";
import type { HookLine } from "../sources/hook-log.ts";
import { context } from "../test/bdd.ts";
import { buildPeriod } from "./period-works.ts";
import { firstBlockMsOf } from "./rows.ts";

type Input = Parameters<typeof buildPeriod>[0];

const build = (over: Partial<Input>) =>
  buildPeriod({
    project: "sample-repo",
    days: 7,
    lastDay: "2026-12-07",
    files: [],
    denies: [],
    hookLines: [],
    firstBlockMs: firstBlockMsOf(over.denies ?? [], over.hookLines ?? []),
    titles: new Map(),
    baseBranches: ["main"],
    judgments: [],
    now: new Date(2026, 11, 20),
    ...over,
  });

const blockedLine = (id: string, atMs: number): HookLine => ({
  at: isoOf(atMs),
  atMs,
  repo: "sample-repo",
  hook: SAMPLE_HOOK,
  outcome: "blocked",
  word: "blocked",
  session: "sess-1",
  test: false,
  call: id,
  branch: "feature/a",
  stage: null,
  stageBy: null,
  mainRepo: "sample-repo",
  track: null,
});

describe("막음 기록의 시작", () => {
  const files = [mainFile(refused("a", december(2, 0)))];
  const line = blockedLine("a", december(2, 0));

  context("거절 기록 없이 훅 기록에만 막음이 있는 경우", () => {
    it("훅 기록의 첫 막음부터 있다고 내고 그 막힘을 센다", () => {
      const { recordedFrom, works } = build({ files, hookLines: [line] });

      expect(recordedFrom.blocks).toBe(isoOf(december(2, 0)));
      expect(works.flatMap(({ runs }) => runs)).toHaveLength(1);
    });
  });

  context("거절 기록보다 훅 기록의 막음이 먼저인 경우", () => {
    it("이른 것을 시작으로 낸다", () => {
      const { recordedFrom } = build({
        files,
        hookLines: [line],
        denies: [denyOf("b", december(3, 0))],
      });

      expect(recordedFrom.blocks).toBe(isoOf(december(2, 0)));
    });
  });

  context("막음의 기록이 이 프로젝트의 첫 막음보다 먼저 시작된 경우", () => {
    it("기록이 시작된 때를 낸다", () => {
      const { recordedFrom } = build({
        files,
        hookLines: [line],
        firstBlockMs: december(1, 0),
      });

      expect(recordedFrom.blocks).toBe(isoOf(december(1, 0)));
    });
  });

  context("훅 기록에 통과한 줄만 있는 경우", () => {
    it("막음의 기록이 없다고 낸다", () => {
      const { recordedFrom } = build({
        files,
        hookLines: [{ ...line, outcome: "passed", word: "pass" }],
      });

      expect(recordedFrom.blocks).toBeNull();
    });
  });
});

describe("이레의 작업", () => {
  context("기간 앞날부터 일했고 첫날과 셋째 날에 이어 막힌 작업인 경우", () => {
    const period = build({
      files: [
        mainFile([
          typedEvent(december(0, 1)),
          ...refused("old", december(0, 2)),
          ...passed("old-next", december(0, 4)),
          typedEvent(december(1, 0)),
          callEvent("commit", december(1, 1), {
            tool: "Bash",
            tried: ["commit"],
          }),
          resultEvent("commit", december(1, 2)),
          ...refused("first", december(1, 3)),
          ...refused("second", december(3, 1)),
          ...passed("last", december(3, 3)),
        ]),
      ],
      denies: [
        denyOf("old", december(0, 2)),
        denyOf("first", december(1, 3)),
        denyOf("second", december(3, 1)),
      ],
    });

    it("작업 하나에 기간 안의 수와 때만 있고 앞으로 이어진다고 낸다", () => {
      expect(period.works).toEqual([
        {
          key: "b:feature/a",
          name: "feature/a",
          nameFrom: "branch",
          track: null,
          continuesBefore: true,
          continuesAfter: false,
          drifted: true,
          unreadAgentFiles: 0,
          state: "ended",
          startedAt: isoOf(december(1, 1)),
          endedAt: isoOf(december(3, 4)),
          calledDays: ["2026-12-01", "2026-12-03"],
          actions: 4,
          instructions: 1,
          commits: 1,
          runs: [
            {
              hook: SAMPLE_HOOK,
              tool: "Edit",
              blocks: [
                {
                  call: "first",
                  at: isoOf(december(1, 3)),
                  again: false,
                },
                {
                  call: "second",
                  at: isoOf(december(3, 1)),
                  again: true,
                },
              ],
              end: "success",
            },
          ],
          violations: [],
        },
      ]);
    });

    it("막음의 기록은 기간 앞의 첫 줄부터 있고 판정의 기록은 없다고 낸다", () => {
      expect(period).toMatchObject({
        days: 7,
        lastDay: "2026-12-07",
        recordedFrom: { blocks: isoOf(december(0, 2)), violations: null },
      });
    });
  });

  context("먼저 부른 긴 행동이 마지막에 부른 행동보다 늦게 끝난 경우", () => {
    it("긴 행동의 결과가 온 때를 작업의 끝으로 낸다", () => {
      const { works } = build({
        files: [
          mainFile([
            callEvent("long", december(2, 1)),
            ...passed("short", december(2, 3)),
            resultEvent("long", december(2, 30)),
          ]),
        ],
      });

      expect(works.map(({ endedAt }) => endedAt)).toEqual([
        isoOf(december(2, 30)),
      ]);
    });
  });

  context("밤에 부른 행동의 결과가 다음 날 온 작업인 경우", () => {
    it("행동을 부른 날만 내고, 끝난 날은 넣지 않는다", () => {
      const { works } = build({
        files: [
          mainFile([
            callEvent("asked", december(2, 1430)),
            resultEvent("asked", december(3, 480)),
          ]),
        ],
      });

      expect(works).toMatchObject([
        { endedAt: isoOf(december(3, 480)), calledDays: ["2026-12-02"] },
      ]);
    });
  });

  context("한 세션이 브랜치 둘을 차례로 거치고 둘째에서 막힌 경우", () => {
    it("막힘이 둘째 브랜치의 작업에만 있다", () => {
      const { works } = build({
        files: [
          mainFile([
            ...passed("a", december(2, 1)),
            ...refused("b", december(2, 3), { branch: "feature/b" }),
          ]),
        ],
        denies: [denyOf("b", december(2, 3))],
      });

      expect(works.map(({ key, runs }) => [key, runs.length])).toEqual([
        ["b:feature/a", 0],
        ["b:feature/b", 1],
      ]);
    });
  });

  context(
    "마지막 행동이 20분 전인 작업, 머지한 작업, 마지막 행동이 3분 전인 작업인 경우",
    () => {
      it("끝남 · 머지함 · 도는 중으로 가른다", () => {
        const nowMs = december(7, 60);
        const { works } = build({
          now: new Date(nowMs),
          files: [
            mainFile(
              passed("quiet", december(7, 39), { branch: "feature/quiet" }),
            ),
            mainFile(
              [
                callEvent("merge", december(7, 50), {
                  branch: "feature/merged",
                  tried: ["merge"],
                }),
                resultEvent("merge", december(7, 51)),
              ],
              "sess-2",
            ),
            mainFile(
              passed("busy", december(7, 56), { branch: "feature/busy" }),
              "sess-3",
            ),
          ],
        });

        expect(works.map(({ name, state }) => [name, state])).toEqual([
          ["feature/quiet", "ended"],
          ["feature/merged", "merged"],
          ["feature/busy", "running"],
        ]);
      });
    },
  );

  context(
    "기준 브랜치에서 일한 세션 둘과 작업 하나가 있고, 한 세션이 막힌 경우",
    () => {
      const base = { branch: "main" };
      const period = build({
        files: [
          mainFile(refused("base-1", december(2, 1), base)),
          mainFile(passed("base-2", december(4, 1), base), "sess-2"),
          mainFile(passed("own", december(3, 1)), "sess-3"),
        ],
        denies: [denyOf("base-1", december(2, 1))],
      });

      it("작업에는 넣지 않고 세션의 수와 막힘을 한 묶음으로 낸다", () => {
        expect(period.works.map(({ key }) => key)).toEqual(["b:feature/a"]);
        expect(period.base).toMatchObject({ sessions: 2, actions: 2 });
        expect(period.base.runs.map(({ blocks }) => blocks.length)).toEqual([
          1,
        ]);
      });
    },
  );

  context(
    "작업의 위반과, 작업을 모르는 위반과, 기간 밖의 위반이 있는 경우",
    () => {
      const period = build({
        files: [mainFile(passed("own", december(2, 1)))],
        judgments: [
          violationOf("before-rule", december(0, 5)),
          violationOf("own-rule", december(2, 5)),
          violationOf("lost-rule", december(3, 5), {
            branch: "feature/gone",
            session: "sess-gone",
          }),
          violationOf("after-rule", december(8, 5)),
        ],
      });

      it("작업의 위반은 그 작업에 붙어 어긋난 작업이 되고, 모르는 것은 따로 낸다", () => {
        expect(period.works).toMatchObject([
          {
            drifted: true,
            violations: [
              {
                stage: "implement",
                at: isoOf(december(2, 5)),
                rule: "own-rule",
              },
            ],
          },
        ]);
        expect(period.unknownViolations.map(({ rule }) => rule)).toEqual([
          "lost-rule",
        ]);
      });

      it("판정의 기록은 첫 판정부터 있다고 낸다", () => {
        expect(period.recordedFrom.violations).toBe(isoOf(december(0, 5)));
      });
    },
  );
});
