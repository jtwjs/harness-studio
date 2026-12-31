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
  test: { blocked: 0, judged: 0 },
  ...over,
});

describe("목록의 처음 차례", () => {
  it("상태의 차례로 놓고 같은 상태에서는 막은 횟수가 큰 것부터 놓는다", () => {
    const rows = [
      row({
        kind: "hook-unknown",
        id: "",
        status: null,
        blocked: { value: 99 },
      }),
      row({ kind: "hook-outside", id: "", status: null }),
      row({ id: "watching", status: "watching" }),
      row({ id: "no-count", blocked: { none: "no-record" } }),
      row({ id: "few-b", blocked: { value: 1 } }),
      row({ id: "few-a", blocked: { value: 1 } }),
      row({ id: "many", blocked: { value: 10 } }),
      row({ id: "none", status: "no-record" }),
      row({ id: "unhit", status: "never-hit" }),
      row({ id: "unseen", status: "nothing-to-see" }),
      row({ id: "across", status: "again-across-sessions" }),
      row({ id: "within", status: "again-in-session" }),
    ];
    const before = [...rows];

    expect(orderRows(rows).map(({ kind, id }) => id || kind)).toEqual([
      "within",
      "across",
      "many",
      "few-a",
      "few-b",
      "no-count",
      "unhit",
      "unseen",
      "none",
      "watching",
      "hook-outside",
      "hook-unknown",
    ]);
    expect(rows).toEqual(before);
  });

  it("같은 상태의 글 규칙은 훅 뒤에 두고 어김이 많은 것부터 놓는다", () => {
    const rule = (id: string, violated: number) =>
      row({
        kind: "rule",
        id,
        status: "watching",
        blocked: { none: "no-record" },
        judgments: { violated, kept: 1, notApplicable: 0, unknown: 0 },
      });
    const rows = [
      row({
        kind: "rule",
        id: "a-no-judgment",
        status: "watching",
        blocked: { none: "no-record" },
        judgments: { none: "no-record" },
      }),
      rule("few-b", 2),
      rule("few-a", 2),
      rule("many", 10),
      row({ id: "z-hook", status: "watching" }),
    ];

    expect(orderRows(rows).map(({ id }) => id)).toEqual([
      "z-hook",
      "many",
      "few-a",
      "few-b",
      "a-no-judgment",
    ]);
  });
});
