import { describe, expect, it } from "vitest";
import { foldLines } from "./fold-lines.ts";
import { context } from "@/shared/test/bdd.ts";

const linesOf = (count: number) =>
  Array.from({ length: count }, (_, index) => `line ${index + 1}`).join("\n");

describe("긴 글 접기", () => {
  context("정한 줄 수를 넘는 글인 경우", () => {
    it("앞의 줄만 남기고 나머지 줄의 수를 낸다", () => {
      expect(foldLines(linesOf(11), 8)).toEqual({
        head: linesOf(8),
        restCount: 3,
      });
    });
  });

  context("정한 줄 수와 같은 글인 경우", () => {
    it("글을 그대로 두고 나머지가 없다고 낸다", () => {
      expect(foldLines(linesOf(8), 8)).toEqual({
        head: linesOf(8),
        restCount: 0,
      });
    });
  });

  context("글 끝에 줄바꿈이 하나 있는 경우", () => {
    it("그 줄바꿈을 한 줄로 세지 않는다", () => {
      expect(foldLines(`${linesOf(8)}\n`, 8).restCount).toBe(0);
      expect(foldLines(`${linesOf(9)}\n`, 8).restCount).toBe(1);
    });
  });
});
