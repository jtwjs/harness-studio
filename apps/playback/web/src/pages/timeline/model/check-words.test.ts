import { describe, expect, it } from "vitest";
import type { Check } from "@/shared/api";
import { context } from "@/shared/test/bdd.ts";
import { checkGroupTitle, checkReason, checkTitle } from "./check-words.ts";

const check = (over: Partial<Check>): Check => ({
  source: "gate",
  name: "tests-pass",
  outcome: "passed",
  reason: null,
  at: "2026-12-01T00:00:00.000Z",
  call: null,
  ...over,
});

describe("확인 하나의 글", () => {
  it.each([
    ["gate", "blocked", "시작 준비 막힘"],
    ["tests-unchanged", "passed", "테스트 보존 통과"],
    ["tests-pass", "error", "테스트 실행 오류"],
    ["local-verify", "skipped", "올리기 전 검증 건너뜀"],
    ["later-gate", "blocked", "later-gate 막힘"],
  ] as const)("%s의 %s는 「%s」이다", (name, outcome, title) => {
    expect(checkTitle(check({ name, outcome }))).toBe(title);
  });

  it.each([
    ["gate", "blocked", "baseline", "기준선에 동의가 없다"],
    [
      "gate",
      "blocked",
      "baseline+open+differs",
      "기준선에 동의가 없다 · 안 정한 것이 남았다 · 문서가 설계서와 다르다",
    ],
    [
      "tests-unchanged",
      "blocked",
      "changed",
      "테스트 파일이나 테스트 설정이 바뀌었다",
    ],
    ["tests-pass", "blocked", "failed", "테스트가 실패했다"],
    ["local-verify", "blocked", "failed", "검증 명령이 실패했다"],
    ["local-verify", "blocked", "dirty", "커밋 안 한 변경이 있다"],
    ["local-verify", "blocked", "moved", "검증하는 동안 커밋이 바뀌었다"],
    ["gate", "skipped", "nodocs", "설계 문서가 없다"],
    ["local-verify", "skipped", "prci", "PR의 CI가 대신 본다"],
    ["tests-pass", "passed", "cached", "앞의 결과를 다시 썼다"],
    ["tests-pass", "blocked", "later-word", "later-word"],
    ["gate", "blocked", "open+later-word", "안 정한 것이 남았다 · later-word"],
    ["tests-pass", "blocked", null, "까닭이 기록에 없음"],
    ["tests-pass", "passed", null, null],
    ["local-verify", "skipped", null, null],
    ["tests-pass", "error", null, "검사하지 못했다"],
    ["tests-pass", "error", "later-word", "검사하지 못했다 · later-word"],
  ] as const)(
    "%s의 %s, 까닭 %s는 「%s」이다",
    (name, outcome, reason, words) => {
      expect(checkReason(check({ name, outcome, reason }))).toBe(words);
    },
  );
});

describe("묶은 확인의 이름", () => {
  context("같은 이름과 결과가 여럿이고 다른 것이 섞인 경우", () => {
    it("이름과 결과마다 처음 나온 차례로 잇고, 둘부터 수를 쓴다", () => {
      const blocked = check({ outcome: "blocked" });

      expect(
        checkGroupTitle([
          blocked,
          check({ name: "gate", outcome: "blocked" }),
          blocked,
          blocked,
        ]),
      ).toBe("테스트 실행 막힘 3번 · 시작 준비 막힘");
    });
  });
});
