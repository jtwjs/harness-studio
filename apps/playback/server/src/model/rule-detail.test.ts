import { describe, expect, it } from "bun:test";
import { december, violationOf } from "../../fixtures/session-events.ts";
import type { RuleRow } from "../contract.ts";
import type { RepoRules } from "../sources/rule-files.ts";
import { context } from "../test/bdd.ts";
import { buildRuleDetail } from "./rule-detail.ts";
import { buildRuleRows } from "./rule-rows.ts";

type Input = Parameters<typeof buildRuleDetail>[0];

const NO_RECORD = { none: "no-record" } as const;
const RANGE = { fromMs: december(2, 0), toMs: december(5, 0) };

const rulesIn = (repo: string): RepoRules => ({
  repo,
  root: `/work/${repo}`,
  rules: [
    { id: "rule-a", strength: "must", file: "a.md", text: "규칙 가의 글" },
  ],
});

const rowWith = (drifted: RuleRow["drifted"]): RuleRow => {
  const [row] = buildRuleRows({
    judgments: [],
    loads: [],
    repoRules: [rulesIn("sample-shop")],
    sessions: new Map(),
    repoOf: ({ repo }) => repo,
    range: RANGE,
    drifts: [],
    firstJudgedMs: null,
  }).rows;
  if (row === undefined) throw new Error("규칙의 줄이 없다");

  return { ...row, drifted };
};

const detailOf = (over: Partial<Input>) =>
  buildRuleDetail({
    row: rowWith({ part: 0, whole: 0 }),
    judgments: [],
    range: RANGE,
    placeOf: new Map(),
    projects: [
      { project: "sample-shop", drifts: [], rules: [rulesIn("sample-shop")] },
    ],
    ...over,
  });

describe("글 규칙 하나의 상세", () => {
  context("기간의 앞과 안과 끝에 판정이 있는 경우", () => {
    it("기간 안의 판정만 새것부터 낸다", () => {
      const { verdicts } = detailOf({
        judgments: [
          december(1, 0),
          december(2, 0),
          december(3, 0),
          december(5, 0),
        ].map((atMs) => violationOf("rule-a", atMs)),
      });

      expect(verdicts?.map(({ at }) => at)).toEqual([
        new Date(december(3, 0)).toISOString(),
        new Date(december(2, 0)).toISOString(),
      ]);
    });
  });

  context("줄의 어긋난 브랜치가 기록 없음인 경우", () => {
    it("프로젝트의 것도 기록 없음이고 빠진 수는 비운다", () => {
      const { ruleProjects, leftOutOfDrift } = detailOf({
        row: rowWith(NO_RECORD),
      });

      expect(leftOutOfDrift).toBeNull();

      expect(ruleProjects).toEqual([
        {
          project: "sample-shop",
          judgments: NO_RECORD,
          drifted: NO_RECORD,
          file: "a.md",
          text: "규칙 가의 글",
        },
      ]);
    });
  });

  context("판정은 있고 규칙 파일에는 없는 프로젝트인 경우", () => {
    it("판정의 수는 내고 파일과 글은 비운다", () => {
      const violation = violationOf("rule-a", december(3, 0));
      const { ruleProjects } = detailOf({
        judgments: [violation],
        placeOf: new Map([
          [violation, { project: "sample-notes", work: null, branch: null }],
        ]),
        projects: [{ project: "sample-notes", drifts: [], rules: [] }],
      });

      expect(ruleProjects).toEqual([
        {
          project: "sample-notes",
          judgments: { violated: 1, kept: 0, notApplicable: 0, unknown: 0 },
          drifted: { part: 0, whole: 0 },
          file: null,
          text: null,
        },
      ]);
    });
  });

  context("규칙도 판정도 없는 프로젝트가 있는 경우", () => {
    it("그 프로젝트는 내지 않는다", () => {
      const { ruleProjects } = detailOf({
        projects: [{ project: "sample-notes", drifts: [], rules: [] }],
      });

      expect(ruleProjects).toEqual([]);
    });
  });
});
