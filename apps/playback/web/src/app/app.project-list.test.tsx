import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { dayHandlers, sampleProjects } from "@/entities/day/api/day.msw.ts";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import { server } from "@/shared/msw/server.ts";
import type { RulesResponse } from "@/shared/api";
import { context } from "@/shared/test/bdd.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";
import { HOOK_ROW } from "@/shared/test/rule-samples.ts";
import {
  findScreen,
  LAST_DAY,
  openAt,
  prepareApp,
  SHOP,
  status,
  WORKS,
} from "./test/open-app.tsx";

prepareApp();

const RULES: RulesResponse = {
  project: "sample-shop",
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: null, violations: null },
  judgments: {
    must: { none: "no-record" },
    recommended: { none: "no-record" },
  },
  nextCounts: [],
  noProjectBlocks: 0,
  noProjectViolations: 0,
  offListHooks: [],
  rows: [HOOK_ROW],
  measured: sampleProjects.measured,
};

const listening = () => {
  const [source, ...others] = FakeEventSource.live;
  if (!source) throw new Error("알림을 듣지 않는다");
  expect(others).toEqual([]);

  return source;
};
/** 더 부르지 않는 것을 보려고 부를 틈을 준다. */
const settle = () =>
  act(() => new Promise<void>((done) => setTimeout(done, 50)));

/** 화면을 열고, 그 뒤로 목록과 상태를 부른 수를 센다. */
const openCounted = async (path: string) => {
  const asked = { lists: 0, statuses: 0 };
  server.use(
    dayHandlers.projects(sampleProjects, () => {
      asked.lists += 1;
    }),
    ruleHandlers.changingStatus(() => {
      asked.statuses += 1;

      return status;
    }),
    ruleHandlers.list(RULES),
  );
  await openAt(path);
  await findScreen("sample-shop");
  await waitFor(() => {
    expect(asked.statuses).toBeGreaterThan(0);
    expect(FakeEventSource.live).toHaveLength(1);
  });
  act(() => listening().connect());
  await settle();
  asked.lists = 0;
  asked.statuses = 0;

  return asked;
};
const notify = (listChanged: boolean) =>
  act(() => listening().send(JSON.stringify({ projects: [], listChanged })));

describe("추가한 프로젝트의 목록이 바뀌었다는 알림", () => {
  context.each([
    ["타임라인", SHOP],
    ["작업", WORKS],
    ["장치", "/p/sample-shop/devices"],
  ])("[%s]에서 받은 경우", (_, path) => {
    it("프로젝트 목록과 상태를 다시 받고, 듣는 연결은 하나 그대로다", async () => {
      const asked = await openCounted(path);
      notify(true);

      await waitFor(() => {
        expect(asked).toEqual({ lists: 1, statuses: 1 });
      });
      expect(listening().url).toBe("/api/events");
    });
  });

  context("목록은 그대로라는 알림을 받은 경우", () => {
    it("목록과 상태를 다시 받지 않는다", async () => {
      const asked = await openCounted(SHOP);
      notify(false);
      await settle();

      expect(asked).toEqual({ lists: 0, statuses: 0 });
    });
  });

  context("끊긴 동안 알림을 놓쳤을 수 있는 경우", () => {
    it("다시 이어지면 목록과 상태를 다시 받는다", async () => {
      const asked = await openCounted(SHOP);
      act(() => listening().drop());
      await settle();
      expect(asked).toEqual({ lists: 0, statuses: 0 });
      act(() => listening().connect());

      await waitFor(() => {
        expect(asked).toEqual({ lists: 1, statuses: 1 });
      });
    });
  });
});
