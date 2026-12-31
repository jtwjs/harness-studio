import { describe, expect, it } from "vitest";
import { splitName } from "./split-name.ts";
import { context } from "@/shared/test/bdd.ts";

describe("줄여도 보일 이름의 끝", () => {
  context("두 이름의 앞이 같은 경우", () => {
    it("서로 다른 끝을 남긴다", () => {
      expect(splitName("feature/order-list-empty-state")).toEqual({
        head: "feature/order-list-e",
        tail: "mpty-state",
      });
      expect(splitName("feature/order-list-empty-search")).toEqual({
        head: "feature/order-list-em",
        tail: "pty-search",
      });
    });
  });
});
