import type { ComponentProps } from "react";

import type { StatusKind } from "@/shared/ui/status-mark";
import type { Table } from "@/shared/ui/table";
import type { TrendBars } from "@/shared/ui/trend-bars";

import { TRENDS } from "./trend-samples";

export type HookRow = {
  type: "hook";
  name: string;
  trend: ComponentProps<typeof TrendBars>["days"];
  blocks: string;
  runs: string;
  rate: string;
  again: string;
  sessions: string;
};

export type DocRow = {
  type: "doc";
  name: string;
  /** 판정한 기록이 없으면 `null`이다. */
  judged: { broken: string; kept: string; rate: string } | null;
};

export type RuleGroup = {
  id: string;
  kind: StatusKind;
  name: string;
  count: string;
  reason: string;
  rows: (HookRow | DocRow)[];
};

export const RULE_COLUMNS = [
  "이름",
  "종류",
  "차단",
  "실행 · 차단율",
  "세션 내 재발",
  "차단 세션",
];

type RuleLayout = Pick<
  ComponentProps<typeof Table>,
  "columnWidths" | "minWidth"
> & { trendStep: ComponentProps<typeof TrendBars>["step"] };

export const RULE_LAYOUTS: Record<"wide" | "narrow", RuleLayout> = {
  wide: {
    columnWidths: [null, 84, 196, 140, 98, 84],
    minWidth: 800,
    trendStep: 4,
  },
  narrow: {
    columnWidths: [null, 66, 122, 130, 82, 70],
    minWidth: 620,
    trendStep: 2,
  },
};

export const RULE_GROUPS: RuleGroup[] = [
  {
    id: "again-in-session",
    kind: "blocked",
    name: "세션 내 재발",
    count: "3",
    reason: "한 세션 안에서 다시 막았다",
    rows: [
      {
        type: "hook",
        name: "require-reading-every-linked-reference-before-editing-a-rule",
        trend: TRENDS.longName,
        blocks: "1,284",
        runs: "128,406",
        rate: "1.0%",
        again: "1,102",
        sessions: "178",
      },
      {
        type: "hook",
        name: "read-before-edit",
        trend: TRENDS.readBeforeEdit,
        blocks: "64",
        runs: "5,120",
        rate: "1.3%",
        again: "25",
        sessions: "39",
      },
      {
        type: "hook",
        name: "name-guard",
        trend: TRENDS.nameGuard,
        blocks: "31",
        runs: "4,806",
        rate: "0.6%",
        again: "9",
        sessions: "22",
      },
    ],
  },
  {
    id: "never-hit",
    kind: "passed",
    name: "차단 없음",
    count: "1",
    reason: "훅 1",
    rows: [
      {
        type: "hook",
        name: "worktree-guard",
        trend: TRENDS.allZero,
        blocks: "0",
        runs: "1,204",
        rate: "0.0%",
        again: "0",
        sessions: "0",
      },
    ],
  },
  {
    id: "no-record",
    kind: "none",
    name: "기록 없음",
    count: "1",
    reason: "판정한 기록도 읽힌 기록도 없다",
    rows: [{ type: "doc", name: "only-in-test-records", judged: null }],
  },
  {
    id: "watching",
    kind: "neutral",
    name: "관찰 중",
    count: "2",
    reason: "어긴 문서 규칙 1 · 상태를 정할 기록이 더 필요하다",
    rows: [
      {
        type: "doc",
        name: "comment-why-only",
        judged: { broken: "6", kept: "44", rate: "12%" },
      },
      {
        type: "doc",
        name: "no-todo-left",
        judged: { broken: "0", kept: "0", rate: "" },
      },
    ],
  },
];

export const NAME_GUARD_STATS = {
  stats: [
    { name: "차단", value: "31", note: "규칙 기록에서 셈" },
    { name: "세션 내 재발", value: "9", note: "차단 31회 중" },
    { name: "차단 세션", value: "22", note: "이 가운데 5개에서 재발" },
    {
      name: "차단율",
      value: "0.6%",
      note: "훅 기록의 실행 4,806회 중 29회",
    },
  ],
  footnotes: [
    "차단율은 두 기록이 다 있는 기간만 센다",
    "전체 기간 11-30 ~ 12-29 · 12-29 14:02 기준",
  ],
};
