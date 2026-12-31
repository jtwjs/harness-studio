import { describe, expect, test } from "vitest";
import { SCENE } from "@/shared/test/rule-samples.ts";
import { sceneKey } from "./scene-key.ts";

const NO_CALL = { ...SCENE, call: null };

describe("한 호출을 규칙 값 둘이 막은 장면 둘", () => {
  describe("장면을 가리키는 값을 낸 경우", () => {
    test("서로 다르다", () => {
      expect(sceneKey({ ...SCENE, ruleValue: "sample-hook/other" })).not.toBe(
        sceneKey(SCENE),
      );
    });
  });
});

describe("부른 번호가 없고 때가 다른 장면 둘", () => {
  describe("장면을 가리키는 값을 낸 경우", () => {
    test("서로 다르다", () => {
      expect(sceneKey({ ...NO_CALL, at: "2026-12-29T06:00:00.000Z" })).not.toBe(
        sceneKey(NO_CALL),
      );
    });
  });
});

describe("다시 받아 다른 칸만 바뀐 같은 장면", () => {
  describe("장면을 가리키는 값을 낸 경우", () => {
    test("앞의 값과 같다", () => {
      expect(sceneKey({ ...SCENE, next: "failure", after: "fixed" })).toBe(
        sceneKey(SCENE),
      );
    });
  });
});
