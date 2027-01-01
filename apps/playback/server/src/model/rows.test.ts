import { describe, expect, it } from "bun:test";
import type { RuleRow } from "../contract.ts";
import { orderRows } from "./rows.ts";

const row = (over: Partial<RuleRow>): RuleRow => ({
  kind: "hook",
  id: "sample-guard",
  strength: null,
  status: "awaiting-judgment",
  reason: null,
  blocked: { value: 0 },
  againInSession: { value: 0 },
  sessions: { value: 0 },
  ran: null,
  skipped: null,
  unseen: null,
  blockedRate: null,
  judgments: null,
  violationRate: null,
  noSession: 0,
  group: null,
  drifted: null,
  blockedAt: [],
  guessed: 0,
  byProject: [],
  blockedEver: null,
  violatedAt: [],
  judgedAt: [],
  judgedEver: null,
  files: [],
  test: { blocked: 0, judged: 0 },
  ...over,
});

describe("목록의 처음 차례", () => {
  it("훅은 어긋난 작업, 막은 횟수, 이름의 차례이고 어느 훅인지 모르는 줄이 그 아래다", () => {
    const drifted = (part: number) => ({ drifted: { part, whole: 9 } });
    const rows = [
      row({
        kind: "hook-unknown",
        id: "",
        status: null,
        blocked: { value: 99 },
      }),
      row({ kind: "hook-outside", id: "", status: null }),
      row({ id: "no-count", ...drifted(0), blocked: { none: "no-record" } }),
      row({ id: "few-b", ...drifted(0), blocked: { value: 1 } }),
      row({ id: "few-a", ...drifted(0), blocked: { value: 1 } }),
      row({ id: "many-blocks", ...drifted(0), blocked: { value: 10 } }),
      row({ id: "one-work", ...drifted(1), blocked: { value: 2 } }),
      row({ id: "two-works", ...drifted(2), blocked: { value: 2 } }),
    ];
    const before = [...rows];

    expect(orderRows(rows).map(({ kind, id }) => id || kind)).toEqual([
      "two-works",
      "one-work",
      "many-blocks",
      "few-a",
      "few-b",
      "no-count",
      "hook-outside",
      "hook-unknown",
    ]);
    expect(rows).toEqual(before);
  });

  it("글 규칙은 모든 훅 줄의 뒤에 두고 묶음, 어긋난 브랜치, 위반, 이름의 차례로 놓는다", () => {
    const rule = (
      id: string,
      group: RuleRow["group"],
      drifted = 0,
      violated = 0,
    ) =>
      row({
        kind: "rule",
        id,
        status: "watching",
        blocked: { none: "no-record" },
        group,
        drifted: { part: drifted, whole: 9 },
        judgments: { violated, kept: 1, notApplicable: 0, unknown: 0 },
      });
    const rows = [
      rule("a-not-judged", "not-judged"),
      rule("b-never-hit", "never-hit"),
      rule("c-kept", "kept"),
      rule("no-work", "violated", 0, 99),
      rule("few-b", "violated", 1, 2),
      rule("few-a", "violated", 1, 2),
      rule("many", "violated", 1, 10),
      rule("two-works", "violated", 2, 2),
      row({ kind: "hook-unknown", id: "", status: null }),
    ];

    expect(orderRows(rows).map(({ kind, id }) => id || kind)).toEqual([
      "hook-unknown",
      "two-works",
      "many",
      "few-a",
      "few-b",
      "no-work",
      "c-kept",
      "b-never-hit",
      "a-not-judged",
    ]);
  });
});
