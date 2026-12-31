import { describe, expect, it } from "bun:test";
import {
  callEvent,
  december,
  denyOf,
  mainFile,
  passed,
  refused,
  typedEvent,
} from "../../fixtures/session-events.ts";
import { context } from "../test/bdd.ts";
import { readRange } from "./range-records.ts";

describe("여러 날의 범위", () => {
  context("작업 하나가 범위의 앞날부터 뒷날까지 이어진 경우", () => {
    const read = readRange({
      range: { fromMs: december(2, 0), toMs: december(5, 0) },
      files: [
        mainFile([
          typedEvent(december(1, 1)),
          ...passed("before", december(1, 2)),
          typedEvent(december(2, 1)),
          ...refused("first", december(2, 2)),
          ...refused("second", december(4, 2)),
          ...passed("merge", december(4, 5), { tried: ["merge"] }),
          callEvent("after", december(5, 0)),
        ]),
      ],
      denies: [
        denyOf("first", december(2, 2)),
        denyOf("second", december(4, 2)),
      ],
      hookLines: [],
      titles: new Map(),
      baseBranches: ["main"],
      judgments: [],
      now: new Date(2026, 11, 20),
    });

    it("범위 안의 행동과 지시만 낸다", () => {
      expect(read.actions.map((action) => action.call)).toEqual([
        "first",
        "second",
        "merge",
      ]);
      expect(read.instructions).toHaveLength(1);
    });

    it("작업은 하나이고 앞뒤로 이어진다", () => {
      expect(read.works).toHaveLength(1);
      expect(read.works[0]).toMatchObject({
        continuesBefore: true,
        continuesAfter: true,
      });
    });

    it("머지한 작업으로 안다", () => {
      expect([...read.mergedKeys]).toEqual(read.works.map(({ key }) => key));
      expect(read.runningKeys.size).toBe(0);
    });
  });
});
