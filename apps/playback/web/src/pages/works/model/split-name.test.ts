import { describe, expect, test } from "vitest";
import { splitName } from "./split-name.ts";

describe("splitName", () => {
  test("앞이 같은 두 이름의 끝을 다르게 남긴다", () => {
    expect(splitName("feature/order-list-empty-state")).toEqual({
      head: "feature/order-list-e",
      tail: "mpty-state",
    });
    expect(splitName("feature/order-list-empty-search")).toEqual({
      head: "feature/order-list-em",
      tail: "pty-search",
    });
  });

  test("끝에 남길 만큼보다 짧은 이름은 모두 끝에 둔다", () => {
    expect(splitName("장바구니")).toEqual({ head: "", tail: "장바구니" });
  });

  test("그림 글자를 반으로 나누지 않는다", () => {
    const { head, tail } = splitName("주문 목록 🛒123456789");

    expect(head).toBe("주문 목록 ");
    expect(tail).toBe("🛒123456789");
  });
});
