import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import { cutNoteOf, readPathWords, withoutHookHead } from "./source-words.ts";

const pieceOf = (text: string) => ({ text, length: text.length, cut: false });

describe("잘린 글의 알림", () => {
  context("글이 잘린 경우", () => {
    it("보이는 글자 수와 전체 글자 수를 적는다", () => {
      expect(
        cutNoteOf({ text: "가".repeat(8000), length: 12_480, cut: true }),
      ).toBe("앞 8,000자만 보인다. 전체는 12,480자다");
    });
  });

  context("글이 다 온 경우", () => {
    it("알림이 없다", () => {
      expect(cutNoteOf(pieceOf("짧은 글"))).toBeUndefined();
    });
  });
});

describe("보인 글의 머리말 빼기", () => {
  context("도구가 머리말을 붙인 경우", () => {
    it("머리말을 글과 글자 수에서 뺀다", () => {
      const head = "PreToolUse:Bash hook error: [sample hook 10]: ";

      expect(withoutHookHead(pieceOf(`${head}하나씩 고른다`))).toEqual(
        pieceOf("하나씩 고른다"),
      );
    });
  });

  context("머리말이 없는 경우", () => {
    it("글을 그대로 둔다", () => {
      const said = pieceOf("hook error: 로 시작하지 않는 글");

      expect(withoutHookHead(said)).toEqual(said);
    });
  });
});

describe("읽은 파일의 글", () => {
  const readOf = (
    range: Parameters<typeof readPathWords>[0]["range"],
  ): string =>
    readPathWords({ tool: "Read", kind: "path", path: "docs/list.md", range });

  context("읽은 자리를 고른 경우", () => {
    it("경로 뒤에 고른 자리를 적는다", () => {
      expect(readOf({ offset: 41, limit: 80, pages: null })).toBe(
        "docs/list.md · 41번째 줄부터 80줄",
      );
      expect(readOf({ offset: null, limit: null, pages: "1-3" })).toBe(
        "docs/list.md · 1-3쪽",
      );
    });
  });

  context("통째로 읽은 경우", () => {
    it("경로만 적는다", () => {
      expect(readOf(null)).toBe("docs/list.md");
      expect(readOf({ offset: null, limit: null, pages: null })).toBe(
        "docs/list.md",
      );
    });
  });
});
