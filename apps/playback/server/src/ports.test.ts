import { describe, expect, it } from "bun:test";
import { readServerPort, readWebPort } from "./ports.ts";
import { context } from "./test/bdd.ts";

describe.each([
  { name: "PLAYBACK_PORT", read: readServerPort, usual: 4310 },
  { name: "PLAYBACK_WEB_PORT", read: readWebPort, usual: 5310 },
])("$name 읽기", ({ name, read, usual }) => {
  context("값이 없거나 빈 글자인 경우", () => {
    it("늘 쓰는 포트를 낸다", () => {
      expect(read({})).toBe(usual);
      expect(read({ [name]: "" })).toBe(usual);
    });
  });

  it.each([
    ["1", 1],
    ["4360", 4360],
    ["65535", 65_535],
  ])("%p를 그 포트로 읽는다", (text, port) => {
    expect(read({ [name]: text })).toBe(port);
  });

  it.each(["0", "65536", "-1", "43.5", "4e3", "0x10", " 4360", "abc"])(
    "%p는 받지 않고 설정의 이름을 말한다",
    (text) => {
      expect(() => read({ [name]: text })).toThrow(name);
    },
  );
});

describe("두 포트", () => {
  context("한쪽의 값만 틀린 경우", () => {
    it("다른 쪽은 그대로 읽는다", () => {
      expect(readServerPort({ PLAYBACK_WEB_PORT: "abc" })).toBe(4310);
      expect(readWebPort({ PLAYBACK_PORT: "abc" })).toBe(5310);
    });
  });
});
