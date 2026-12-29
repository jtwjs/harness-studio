import { describe, expect, test } from "bun:test";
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
  noSession: 0,
  daily: [],
  test: { blocked: 0, judged: 0 },
  ...over,
});

describe("목록의 처음 차례", () => {
  test("상태의 차례로 놓고 같은 상태에서는 막은 횟수가 큰 것부터 놓는다", () => {
    const rows = [
      row({
        kind: "hook-unknown",
        id: "",
        status: null,
        blocked: { value: 99 },
      }),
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

    expect(orderRows(rows).map(({ id }) => id)).toEqual([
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
      "",
    ]);
    expect(rows).toEqual(before);
  });
});
