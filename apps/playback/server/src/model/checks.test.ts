import { describe, expect, it } from "bun:test";
import {
  backgroundEndEvent,
  callEvent,
  december,
  isoOf,
  mainFile,
  MINUTE_MS,
  resultEvent,
} from "../../fixtures/session-events.ts";
import type { GateLine } from "../sources/hook-log.ts";
import type { SessionEvent } from "../sources/session-log.ts";
import { context } from "../test/bdd.ts";
import { linkChecks } from "./checks.ts";

const RANGE = { fromMs: december(1, 0), toMs: december(2, 0) };
const at = (minute: number) => december(1, minute);

const shell = (
  id: string,
  from: number,
  to: number | null,
  background = false,
): SessionEvent[] => [
  callEvent(id, at(from), { tool: "Bash" }),
  ...(to === null ? [] : [resultEvent(id, at(to), { background })]),
];
/** 부르자마자 결과가 오고, 끝은 알림으로 온다. */
const inBackground = (
  id: string,
  from: number,
  endedAt: number | null,
): SessionEvent[] => [
  ...shell(id, from, from, true),
  ...(endedAt === null ? [] : [backgroundEndEvent(id, at(endedAt))]),
];

const gate = (startedMs: number, over: Partial<GateLine> = {}): GateLine => ({
  name: "tests-pass",
  outcome: "passed",
  reason: null,
  startedMs,
  session: "sess-1",
  ...over,
});

type Files = Parameters<typeof linkChecks>[0]["files"];

const linkIn = (files: Files, gateLines: GateLine[], dayCalls?: string[]) =>
  linkChecks({
    gateLines,
    files,
    range: RANGE,
    actions: (
      dayCalls ??
      files.flatMap(({ events }) =>
        (events ?? []).flatMap((event) =>
          event.kind === "call" ? event.call : [],
        ),
      )
    ).map((call) => ({ call })),
  });
const callsFor = (events: SessionEvent[], gateLine: GateLine) =>
  linkIn([mainFile(events)], [gateLine]).map(({ call }) => call);

describe("게이트를 부른 행동", () => {
  it("게이트마다 이름 · 결과 · 까닭 · 시작한 때를 때의 차례로 낸다", () => {
    const checks = linkIn(
      [mainFile(shell("a", 1, 9))],
      [
        gate(at(5), { outcome: "unseen", reason: "later-word" }),
        gate(at(2)),
        gate(at(4), { outcome: "skipped", reason: "prci" }),
        gate(at(3), { name: "gate", outcome: "blocked", reason: "open" }),
      ],
    );

    const common = { source: "gate", name: "tests-pass", call: "a" } as const;
    expect(checks).toEqual([
      { ...common, outcome: "passed", reason: null, at: isoOf(at(2)) },
      {
        ...common,
        name: "gate",
        outcome: "blocked",
        reason: "open",
        at: isoOf(at(3)),
      },
      { ...common, outcome: "skipped", reason: "prci", at: isoOf(at(4)) },
      { ...common, outcome: "error", reason: "later-word", at: isoOf(at(5)) },
    ]);
  });

  context("같은 세션의 셸 행동 둘이 돌고 있는 경우", () => {
    it("먼저 시작한 것이다", () => {
      const events = [...shell("first", 1, 9), ...shell("second", 2, 8)];

      expect(callsFor(events, gate(at(5)))).toEqual(["first"]);
    });
  });

  context("앞에서 끝났거나 뒤에 시작한 셸 행동과 다른 도구뿐인 경우", () => {
    it("비어 있다", () => {
      const events = [
        ...shell("before", 1, 2),
        callEvent("edit", at(3)),
        resultEvent("edit", at(9)),
        ...shell("after", 6, 9),
      ];

      expect(callsFor(events, gate(at(5)))).toEqual([null]);
    });
  });

  context("결과가 아직 없는 셸 행동인 경우", () => {
    it("아직 도는 그 행동이다", () => {
      expect(callsFor(shell("open", 1, null), gate(at(5)))).toEqual(["open"]);
    });
  });

  context("기록의 때가 초까지만 적혀 게이트가 조금 이른 경우", () => {
    it("1초까지만 봐준다", () => {
      const events = shell("a", 5, 9);

      expect(callsFor(events, gate(at(5) - 1000))).toEqual(["a"]);
      expect(callsFor(events, gate(at(5) - 1001))).toEqual([null]);
    });
  });

  context("백그라운드로 돌린 셸 행동만 둘 돌고 있는 경우", () => {
    it("늦게 시작한 것이다", () => {
      const events = [
        ...inBackground("early", 1, null),
        ...inBackground("late", 2, 20),
      ];

      expect(callsFor(events, gate(at(5)))).toEqual(["late"]);
    });
  });

  context("백그라운드와 그냥 돌린 셸 행동이 같이 돌고 있는 경우", () => {
    it("그냥 돌린 것이다", () => {
      const events = [
        ...inBackground("behind", 1, null),
        ...shell("front", 2, 9),
        ...inBackground("later", 3, null),
      ];

      expect(callsFor(events, gate(at(5)))).toEqual(["front"]);
    });
  });

  context("백그라운드로 돌린 셸 행동이 게이트보다 먼저 끝난 경우", () => {
    it("비어 있다", () => {
      expect(callsFor(inBackground("done", 1, 3), gate(at(5)))).toEqual([null]);
    });
  });

  context("맡긴 에이전트가 게이트를 돌린 경우", () => {
    it("맡긴 에이전트의 셸 행동이다", () => {
      const helper = {
        session: "sess-1",
        agent: "helper-1",
        delegated: { by: "ask" },
        events: shell("h-1", 1, 9),
      };

      const checks = linkIn([mainFile([]), helper], [gate(at(5))]);

      expect(checks.map(({ call }) => call)).toEqual(["h-1"]);
    });
  });

  context("받은 파일에 없는 세션이거나 세션을 모르는 경우", () => {
    it("그 게이트를 내지 않는다", () => {
      const gates = [
        gate(at(5), { session: "sess-other" }),
        gate(at(5), { session: null }),
      ];

      expect(linkIn([mainFile(shell("a", 1, 9))], gates)).toEqual([]);
    });
  });

  context("자정을 넘겨 돈 셸 행동이 부른 경우", () => {
    it("게이트가 시작한 날이 아니라 그 행동의 날에 낸다", () => {
      const late = mainFile(shell("late", 24 * 60 - 5, 24 * 60 + 9));
      const nextDay = gate(RANGE.toMs + MINUTE_MS);

      expect(linkIn([late], [nextDay]).map(({ call }) => call)).toEqual([
        "late",
      ]);

      const before = mainFile(shell("before", -5, 9));
      expect(linkIn([before], [gate(at(1))], [])).toEqual([]);
    });
  });

  context("부른 행동을 못 찾았고 다른 날에 시작한 경우", () => {
    it("그 게이트를 내지 않는다", () => {
      const gates = [gate(RANGE.fromMs - 1), gate(RANGE.toMs)];

      expect(linkIn([mainFile([])], gates)).toEqual([]);
    });
  });
});
