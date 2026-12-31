import { describe, expect, it } from "bun:test";
import { describeOldBun } from "./bun-version.ts";
import { context } from "./test/bdd.ts";

const REQUIRED = "1.5.0";

describe("레포가 정한 Bun의 판 1.5.0", () => {
  context("이 컴퓨터의 Bun이 1.4.9인 경우", () => {
    it("지금 판과 필요한 판, 올리는 명령을 한 줄로 알린다", () => {
      const message = describeOldBun({ current: "1.4.9", required: REQUIRED });

      expect(message).toContain("1.4.9");
      expect(message).toContain(REQUIRED);
      expect(message).toContain("bun upgrade");
      expect(message).not.toContain("\n");
    });
  });

  context("이 컴퓨터의 Bun이 1.5.0이거나 1.10.0인 경우", () => {
    it("알릴 것이 없다", () => {
      const messages = ["1.5.0", "1.10.0"].map((current) =>
        describeOldBun({ current, required: REQUIRED }),
      );

      expect(messages).toEqual([null, null]);
    });
  });
});
