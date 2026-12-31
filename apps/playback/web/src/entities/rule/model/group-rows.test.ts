import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import {
  HOOK_ROW,
  RULE_ROW,
  UNKNOWN_HOOK_ROW,
} from "@/shared/test/rule-samples.ts";
import { groupRows } from "./group-rows.ts";

const AGAIN_HOOK = {
  ...HOOK_ROW,
  id: "again",
  status: "again-in-session" as const,
};
const CLEAN_HOOK = { ...HOOK_ROW, id: "clean", status: "never-hit" as const };
const KEPT_RULE = { ...RULE_ROW, id: "kept", status: "never-hit" as const };
const VIOLATED_RULE = {
  ...RULE_ROW,
  id: "violated",
  status: "watching" as const,
  judgments: { violated: 6, kept: 44, notApplicable: 0, unknown: 0 },
  violationRate: { part: 6, whole: 50 },
};
const UNJUDGED_RULE = {
  ...RULE_ROW,
  id: "unjudged",
  status: "watching" as const,
  judgments: { none: "no-record" as const },
  violationRate: { none: "no-record" as const },
};

describe("상태가 여럿이고 훅과 문서 규칙이 섞인 목록", () => {
  const { groups, unknownHook } = groupRows([
    AGAIN_HOOK,
    CLEAN_HOOK,
    KEPT_RULE,
    VIOLATED_RULE,
    UNJUDGED_RULE,
    UNKNOWN_HOOK_ROW,
  ]);

  context("상태로 묶은 경우", () => {
    it("묶음이 받은 상태의 차례로 놓인다", () => {
      expect(groups.map(({ status }) => status)).toEqual([
        "again-in-session",
        "never-hit",
        "watching",
      ]);
    });

    it("훅과 위반이 있는 문서 규칙은 줄로 남고, 위반이 없는 문서 규칙은 접을 것에 든다", () => {
      expect(
        groups.map(({ rows, folded }) => ({
          rows: rows.map(({ id }) => id),
          folded: folded.map(({ id }) => id),
        })),
      ).toEqual([
        { rows: ["again"], folded: [] },
        { rows: ["clean"], folded: ["kept"] },
        { rows: ["violated"], folded: ["unjudged"] },
      ]);
    });

    it("훅 모름은 어느 묶음에도 없고 따로 나온다", () => {
      expect(unknownHook).toEqual(UNKNOWN_HOOK_ROW);
    });
  });
});

describe("훅 모름이 없는 목록", () => {
  context("상태로 묶은 경우", () => {
    it("훅 모름의 자리가 비어 있다", () => {
      expect(groupRows([AGAIN_HOOK]).unknownHook).toBeNull();
    });
  });
});
