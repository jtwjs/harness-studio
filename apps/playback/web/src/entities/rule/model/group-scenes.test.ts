import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import { SCENE } from "@/shared/test/rule-samples.ts";
import { groupScenes } from "./group-scenes.ts";

const sceneOf = (call: string, session: string | null) => ({
  ...SCENE,
  call,
  session,
});

describe("두 세션의 장면이 섞이고 세션을 모르는 장면이 맨 앞에 온, 새것부터 놓인 장면들", () => {
  context("세션으로 묶은 경우", () => {
    it("세션은 새것부터, 한 세션 안은 옛것부터이고, 세션을 모르는 묶음이 맨 아래다", () => {
      const groups = groupScenes([
        sceneOf("unknown", null),
        sceneOf("late-3", "late"),
        sceneOf("early-2", "early"),
        sceneOf("late-1", "late"),
        sceneOf("early-1", "early"),
      ]);

      expect(
        groups.map(({ session, scenes }) => ({
          session,
          calls: scenes.map(({ call }) => call),
        })),
      ).toEqual([
        { session: "late", calls: ["late-1", "late-3"] },
        { session: "early", calls: ["early-1", "early-2"] },
        { session: null, calls: ["unknown"] },
      ]);
    });
  });
});
