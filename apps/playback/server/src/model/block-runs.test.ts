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
} from "../../fixtures/session-events.ts";
import type { Deny } from "../sources/rule-log.ts";
import type { SessionEvent } from "../sources/session-log.ts";
import { context } from "../test/bdd.ts";
import { runBlocks } from "./block-runs.ts";
import { readRange } from "./range-records.ts";

const OTHER_HOOK = "other-guard";
const at = (minute: number) => december(2, minute);
const deny = (id: string, minute: number, hook?: string) =>
  denyOf(id, at(minute), hook);

const runsOf = (
  events: SessionEvent[],
  denies: Deny[],
  now = new Date(2026, 11, 20),
) =>
  runBlocks(
    readRange({
      range: { fromMs: at(0), toMs: december(3, 0) },
      files: [mainFile(events)],
      denies,
      hookLines: [],
      titles: new Map(),
      baseBranches: ["main"],
      judgments: [],
      now,
    }),
  );
const callsAndEnds = (runs: ReturnType<typeof runsOf>) =>
  runs.map(({ hook, blocks, end }) => [hook, blocks.map((b) => b.call), end]);

describe("막힌 행동을 잇는 줄", () => {
  context("같은 훅에 세 번 이어 막힌 뒤 통과한 경우", () => {
    it("한 줄에 막힘 셋과 처음의 도구와 마지막 결과가 있다", () => {
      expect(
        runsOf(
          [
            ...refused("a-1", at(1), { tool: "Write" }),
            ...refused("a-2", at(3)),
            ...refused("a-3", at(5)),
            ...passed("a-4", at(7)),
          ],
          [deny("a-1", 1), deny("a-2", 3), deny("a-3", 5)],
        ),
      ).toEqual([
        {
          work: "b:feature/a",
          hook: SAMPLE_HOOK,
          tool: "Write",
          blocks: [
            { call: "a-1", at: isoOf(at(1)), again: false },
            { call: "a-2", at: isoOf(at(3)), again: true },
            { call: "a-3", at: isoOf(at(5)), again: true },
          ],
          end: "success",
        },
      ]);
    });
  });

  context("한 메시지에서 같이 부른 둘이 막힌 경우", () => {
    it("한 줄이고 막힘은 둘이다", () => {
      const same = { message: "msg-same" };

      expect(
        callsAndEnds(
          runsOf(
            [
              callEvent("b-1", at(1), same),
              callEvent("b-2", at(1), same),
              resultEvent("b-1", at(2), { failed: true }),
              resultEvent("b-2", at(2), { failed: true }),
              ...passed("b-3", at(3)),
            ],
            [deny("b-1", 1), deny("b-2", 1)],
          ),
        ),
      ).toEqual([[SAMPLE_HOOK, ["b-1", "b-2"], "success"]]);
    });
  });

  context("막힌 다음 행동이 다른 훅에 막힌 경우", () => {
    it("앞줄은 다른 훅에 막힘으로 끝나고 다른 훅의 줄이 따로 있다", () => {
      expect(
        callsAndEnds(
          runsOf(
            [
              ...refused("c-1", at(1)),
              ...refused("c-2", at(3)),
              callEvent("c-3", at(5)),
              resultEvent("c-3", at(6), { failed: true }),
            ],
            [deny("c-1", 1), deny("c-2", 3, OTHER_HOOK)],
          ),
        ),
      ).toEqual([
        [SAMPLE_HOOK, ["c-1"], "blocked-other"],
        [OTHER_HOOK, ["c-2"], "failure"],
      ]);
    });
  });

  context("막힌 뒤 한 번 통과하고 같은 훅에 다시 막힌 경우", () => {
    it("잇지 않고 두 줄이다", () => {
      expect(
        callsAndEnds(
          runsOf(
            [
              ...refused("d-1", at(1)),
              ...passed("d-2", at(3)),
              ...refused("d-3", at(5)),
              typedEvent(at(7)),
              ...passed("d-4", at(8)),
            ],
            [deny("d-1", 1), deny("d-3", 5)],
          ),
        ),
      ).toEqual([
        [SAMPLE_HOOK, ["d-1"], "success"],
        [SAMPLE_HOOK, ["d-3"], "user-interrupted"],
      ]);
    });
  });

  context("막힌 뒤 다음 행동이 없거나 그 결과가 아직 없는 경우", () => {
    it("끝난 세션이면 없음이고, 도는 세션이면 도는 중이다", () => {
      const lastBlocked = refused("e-1", at(1));
      const denies = [deny("e-1", 1)];

      expect(callsAndEnds(runsOf(lastBlocked, denies))).toEqual([
        [SAMPLE_HOOK, ["e-1"], "none"],
      ]);
      expect(
        callsAndEnds(
          runsOf(
            [...lastBlocked, callEvent("e-2", at(3))],
            denies,
            new Date(at(4)),
          ),
        ),
      ).toEqual([[SAMPLE_HOOK, ["e-1"], "running"]]);
    });
  });

  context("다음 행동의 결과가 없는 채로 세션이 끝난 경우", () => {
    it("도는 중이 아니라 결과 기록이 없다고 낸다", () => {
      expect(
        callsAndEnds(
          runsOf(
            [...refused("g-1", at(1)), callEvent("g-2", at(3))],
            [deny("g-1", 1)],
          ),
        ),
      ).toEqual([[SAMPLE_HOOK, ["g-1"], "no-record"]]);
    });
  });

  context("이어 막히는 사이에 브랜치를 옮긴 경우", () => {
    it("작업마다 한 줄이고 자기 막힘만 있다", () => {
      expect(
        runsOf(
          [
            ...refused("f-1", at(1)),
            ...refused("f-2", at(3), { branch: "feature/b" }),
          ],
          [deny("f-1", 1), deny("f-2", 3)],
        ).map(({ work, blocks, end }) => [work, blocks.length, end]),
      ).toEqual([
        ["b:feature/a", 1, "none"],
        ["b:feature/b", 1, "none"],
      ]);
    });
  });
});
