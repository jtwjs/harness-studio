import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { cn } from "./cn.ts";

const styles = readFileSync(
  join(import.meta.dirname, "../../app/styles/index.css"),
  "utf8",
);

const textSizeNames = () =>
  Array.from(
    styles.matchAll(/^\s*--text-([a-z]+(?:-[a-z]+)*):/gm),
    ([, name]) => name,
  );

describe("글자 크기 클래스를 받은 부품", () => {
  describe("글자 색을 같이 준 경우", () => {
    test("크기와 색이 둘 다 남는다", () => {
      expect(cn("text-dense", "text-ink-mute")).toBe(
        "text-dense text-ink-mute",
      );
    });
  });

  describe("다른 크기를 뒤에 준 경우", () => {
    test("뒤에 준 크기만 남는다", () => {
      expect(cn("text-dense", "text-title")).toBe("text-title");
    });
  });
});

describe("스타일 파일에 정한 글자 크기", () => {
  test("이름마다 크기로 읽혀 글자 색과 같이 남는다", () => {
    const sizes = textSizeNames().map((name) => `text-${name}`);

    expect(sizes).toHaveLength(7);
    expect(sizes.map((size) => cn(size, "text-ink"))).toEqual(
      sizes.map((size) => `${size} text-ink`),
    );
  });
});
