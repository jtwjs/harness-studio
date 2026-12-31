import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cn } from "./cn.ts";
import { context } from "@/shared/test/bdd.ts";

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
  context("글자 색을 같이 준 경우", () => {
    it("크기와 색이 둘 다 남는다", () => {
      expect(cn("text-body", "text-ink-mute")).toBe("text-body text-ink-mute");
    });
  });

  context("다른 크기를 뒤에 준 경우", () => {
    it("뒤에 준 크기만 남는다", () => {
      expect(cn("text-body", "text-title")).toBe("text-title");
    });
  });
});

describe("스타일 파일에 정한 글자 크기", () => {
  it("이름마다 크기로 읽혀 글자 색과 같이 남는다", () => {
    const sizes = textSizeNames().map((name) => `text-${name}`);

    expect(sizes).toHaveLength(8);
    expect(sizes.map((size) => cn(size, "text-ink"))).toEqual(
      sizes.map((size) => `${size} text-ink`),
    );
  });
});
