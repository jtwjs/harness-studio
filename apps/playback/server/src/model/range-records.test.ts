import { describe, expect, test } from "bun:test";
import type { Deny } from "../sources/rule-log.ts";
import type { SessionEvent } from "../sources/session-log.ts";
import { readRange } from "./range-records.ts";

type CallEvent = Extract<SessionEvent, { kind: "call" }>;

const MINUTE_MS = 60_000;
/** 12월의 날과 그날 0시부터 센 분이다. */
const at = (day: number, minute: number) =>
  new Date(2026, 11, day).getTime() + minute * MINUTE_MS;

const place = { branch: "feature/a", folder: "/work/sample-repo" };

const call = (
  id: string,
  atMs: number,
  over: Partial<CallEvent> = {},
): CallEvent => ({
  ...place,
  kind: "call",
  call: id,
  message: `msg-${id}`,
  tool: "Edit",
  atMs,
  targetName: null,
  tried: [],
  ...over,
});
const result = (id: string, atMs: number, failed = false): SessionEvent => ({
  kind: "result",
  call: id,
  failed,
  userDecided: false,
  recorded: [],
  atMs,
});
const typed = (atMs: number): SessionEvent => ({
  ...place,
  kind: "user",
  atMs,
});
const denied = (id: string, atMs: number) => [
  call(id, atMs),
  result(id, atMs + MINUTE_MS, true),
];
const deny = (id: string): Deny => ({
  t: new Date(at(1, 0)).toISOString(),
  atMs: at(1, 0),
  repo: "sample-repo",
  session: "sess-1",
  rule: "sample-guard/pattern-a",
  tool: "Edit",
  call: id,
  branch: "feature/a",
  dir: "sample-repo",
  hook: "sample-guard",
  origin: null,
  harness: "0.0.0",
});

describe("여러 날의 범위", () => {
  describe("작업 하나가 범위의 앞날부터 뒷날까지 이어지고 날을 넘겨 또 막힌 경우", () => {
    const read = readRange({
      range: { fromMs: at(2, 0), toMs: at(5, 0) },
      files: [
        {
          session: "sess-1",
          agent: "sess-1",
          delegated: null,
          events: [
            typed(at(1, 1)),
            call("before", at(1, 2)),
            result("before", at(1, 3)),
            typed(at(2, 1)),
            ...denied("first", at(2, 2)),
            ...denied("second", at(4, 2)),
            call("merge", at(4, 5), { tried: ["merge"] }),
            result("merge", at(4, 6)),
            call("after", at(5, 0)),
          ],
        },
      ],
      denies: [deny("first"), deny("second")],
      hookLines: [],
      titles: new Map(),
      baseBranches: ["main"],
      judgments: [],
      now: new Date(2026, 11, 20),
    });

    test("범위 안의 행동과 지시만 낸다", () => {
      expect(read.actions.map((action) => action.call)).toEqual([
        "first",
        "second",
        "merge",
      ]);
      expect(read.instructions).toHaveLength(1);
    });

    test("날을 넘겨 또 막힌 것을 잇는다", () => {
      expect(
        read.actions.map(({ blocks }) => blocks.map(({ again }) => again)),
      ).toEqual([[false], [true], []]);
    });

    test("작업은 하나이고 앞뒤로 이어진다", () => {
      expect(read.works).toHaveLength(1);
      expect(read.works[0]).toMatchObject({
        continuesBefore: true,
        continuesAfter: true,
      });
    });

    test("머지한 작업으로 안다", () => {
      expect([...read.mergedKeys]).toEqual(read.works.map(({ key }) => key));
      expect(read.runningKeys.size).toBe(0);
    });
  });
});
