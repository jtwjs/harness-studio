import { describe, expect, test } from "vitest";
import {
  type ActivityResponse,
  type Count,
  createQueryClient,
  type DayResponse,
  type ProjectsResponse,
  type SessionPlacesResponse,
} from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { dayQueries } from "./day-queries.ts";
import { dayHandlers } from "./day.msw.ts";

type Work = DayResponse["works"][number];
type Action = DayResponse["actions"][number];

// 값이 하나라도 빠지면 타입 검사가 잡는다.
const every = <Key extends string>(keys: Record<Key, true>) =>
  Object.keys(keys) as Key[];

const STAGES = every<Action["stage"]>({
  design: true,
  plan: true,
  implement: true,
  review: true,
  retro: true,
  "wrap-up": true,
  unknown: true,
  outside: true,
});
const STAGE_SOURCES = every<Action["stageSource"]>({
  delegated: true,
  record: true,
  carried: true,
  none: true,
});
const NAMES_FROM = every<Work["nameFrom"]>({
  title: true,
  track: true,
  branch: true,
  session: true,
});
const MADE = every<Action["made"][number]>({
  commit: true,
  pr: true,
  merge: true,
});
const JUDGED_STAGES = every<DayResponse["violations"][number]["stage"]>({
  plan: true,
  implement: true,
});
const NO_COUNTS = every<Extract<Count, { none: string }>["none"]>({
  "no-record": true,
  counting: true,
  unreadable: true,
});
const WORK_KINDS = every<Work["kind"]>({ work: true, session: true });

const PROJECT = "sample-shop";
const DAY = "2026-12-01";
const AT = "2026-12-01T10:00:00+09:00";
const MEASURED = { from: AT, to: null, readAt: AT };

const WORK: Work = {
  key: "work-1",
  name: "만든 이름",
  nameFrom: "title",
  kind: "work",
  continuesBefore: false,
  continuesAfter: true,
  drifted: true,
  unreadAgentFiles: 1,
  running: true,
};
const ACTION: Action = {
  call: "toolu_sample_0001",
  work: "work-1",
  agent: "sess-0001",
  delegated: { by: "toolu_sample_0000" },
  message: "msg_sample_01",
  startedAt: AT,
  endedAt: AT,
  failed: true,
  waitedForUser: true,
  tool: "Edit",
  targetName: "sample.ts",
  stage: "implement",
  stageSource: "record",
  blocks: [
    { hook: "sample-guard", again: false },
    { hook: "sample-guard", again: true },
  ],
  nextCall: "toolu_sample_0002",
  made: MADE,
};

const PROJECTS: ProjectsResponse = {
  projects: [
    {
      key: PROJECT,
      name: "sample-shop",
      short: "SS",
      colorIndex: 0,
      lastDay: DAY,
    },
    {
      key: "sample-notes",
      name: "sample-notes",
      short: "SN",
      colorIndex: 1,
      lastDay: null,
    },
  ],
  measured: MEASURED,
};
const SAMPLE_DAY: DayResponse = {
  project: PROJECT,
  day: DAY,
  hasStageRecord: true,
  works: [
    ...NAMES_FROM.map((nameFrom) => ({ ...WORK, nameFrom })),
    ...WORK_KINDS.map((kind) => ({ ...WORK, kind })),
  ],
  actions: [
    ...STAGES.map((stage) => ({ ...ACTION, stage })),
    ...STAGE_SOURCES.map((stageSource) => ({ ...ACTION, stageSource })),
    { ...ACTION, delegated: { by: null } },
    {
      ...ACTION,
      delegated: null,
      endedAt: null,
      targetName: null,
      blocks: [],
      nextCall: null,
      made: [],
    },
  ],
  instructions: [{ work: "work-1", at: AT }],
  unreadAgentFiles: 1,
  violations: [
    ...JUDGED_STAGES.map((stage) => ({
      work: "work-1",
      stage,
      at: AT,
      rule: "sample-rule",
    })),
    { work: null, stage: "plan", at: AT, rule: "sample-rule" },
  ],
  measured: MEASURED,
};

const PLACES: SessionPlacesResponse = {
  guessed: [{ project: PROJECT, sessions: 12 }],
  unknown: { sessions: 3, actions: 0, lastDay: null },
  measured: MEASURED,
};

const ACTIVITY: ActivityResponse = {
  project: PROJECT,
  firstDay: DAY,
  days: [
    { day: DAY, actions: { value: 412 }, blocks: { value: 0 } },
    ...NO_COUNTS.map((none) => ({
      day: DAY,
      actions: { none },
      blocks: { none },
    })),
  ],
  measured: MEASURED,
};

describe("계약이 정한 값이 하나도 빠짐없이 든 하루", () => {
  describe("화면이 프로젝트와 하루와 날마다의 수와 세션을 놓은 자리의 답을 받은 경우", () => {
    test("모든 값을 받아들인다", async () => {
      server.use(
        dayHandlers.projects(PROJECTS),
        dayHandlers.day(PROJECT, DAY, SAMPLE_DAY),
        dayHandlers.places(PLACES),
        dayHandlers.activity(PROJECT, DAY, ACTIVITY),
      );
      const client = createQueryClient();

      expect(await client.fetchQuery(dayQueries.projects())).toEqual(PROJECTS);
      expect(await client.fetchQuery(dayQueries.day(PROJECT, DAY))).toEqual(
        SAMPLE_DAY,
      );
      expect(await client.fetchQuery(dayQueries.places())).toEqual(PLACES);
      expect(
        await client.fetchQuery(dayQueries.activity(PROJECT, DAY)),
      ).toEqual(ACTIVITY);
    });
  });
});
