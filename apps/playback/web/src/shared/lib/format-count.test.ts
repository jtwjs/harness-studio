import { describe, expect, test } from "vitest";
import { formatCount } from "./format-count.ts";

describe("수를 글로 쓰기", () => {
  test.each([
    [0, "0"],
    [999, "999"],
    [1204, "1,204"],
    [1234567, "1,234,567"],
  ])("세 자리마다 쉼표를 넣는다: %i", (count, text) => {
    expect(formatCount(count)).toBe(text);
  });
});
