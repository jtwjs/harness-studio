import { describe, expect, it } from "bun:test";
import { isIn } from "./range.ts";

describe("기간에 드는 때", () => {
  it("시작은 들고 끝은 들지 않는다", () => {
    const range = { fromMs: 10, toMs: 20 };

    expect([9, 10, 19, 20].map((atMs) => isIn(range, { atMs }))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});
