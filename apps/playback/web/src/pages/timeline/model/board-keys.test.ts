import { describe, expect, it } from "vitest";
import { sampleDay } from "@/entities/day/api/day.msw.ts";
import { moveBy } from "./board-keys.ts";
import { context } from "@/shared/test/bdd.ts";

const { actions } = sampleDay;
const from = (key: string, current: string) =>
  moveBy(key, { actions, current });

describe("화살표로 다음에 갈 행동", () => {
  it("왼쪽과 오른쪽은 다른 작업의 행동을 건너 같은 작업의 앞뒤 행동이다", () => {
    expect(from("ArrowRight", "list-03")).toBe("list-04");
    expect(from("ArrowLeft", "list-04")).toBe("list-03");
    expect(from("ArrowRight", "cart-04")).toBe("cart-help-02");
  });

  it("위와 아래는 같은 작업의 앞뒤 막힌 행동이다", () => {
    expect(from("ArrowDown", "list-ask")).toBe("list-08");
    expect(from("ArrowDown", "list-08")).toBe("list-09");
    expect(from("ArrowUp", "list-12")).toBe("list-09");
  });

  context("그쪽에 갈 행동이 없는 경우", () => {
    it("null이다", () => {
      expect(from("ArrowLeft", "list-01")).toBeNull();
      expect(from("ArrowRight", "list-15")).toBeNull();
      expect(from("ArrowUp", "list-08")).toBeNull();
      expect(from("ArrowDown", "list-09")).toBeNull();
      expect(from("ArrowDown", "cart-01")).toBeNull();
    });
  });

  context("화살표가 아닌 키이거나 지금 행동이 그날에 없는 경우", () => {
    it("null이다", () => {
      expect(from("Enter", "list-03")).toBeNull();
      expect(from("j", "list-03")).toBeNull();
      expect(from("ArrowRight", "gone")).toBeNull();
    });
  });
});
