import type { Check } from "@/shared/api";

export const CHECK_OUTCOME_WORDS = {
  passed: "통과",
  blocked: "막힘",
  skipped: "건너뜀",
  error: "오류",
} as const satisfies Record<Check["outcome"], string>;

export const CHECK_NAME_WORDS: ReadonlyMap<string, string> = new Map([
  ["gate", "시작 준비"],
  ["tests-unchanged", "테스트 보존"],
  ["tests-pass", "테스트 실행"],
  ["local-verify", "올리기 전 검증"],
]);

export const CHECK_REASON_WORDS: ReadonlyMap<
  string,
  ReadonlyMap<string, string>
> = new Map([
  [
    "gate",
    new Map([
      ["baseline", "기준선에 동의가 없다"],
      ["open", "안 정한 것이 남았다"],
      ["differs", "문서가 설계서와 다르다"],
    ]),
  ],
  [
    "tests-unchanged",
    new Map([["changed", "테스트 파일이나 테스트 설정이 바뀌었다"]]),
  ],
  ["tests-pass", new Map([["failed", "테스트가 실패했다"]])],
  [
    "local-verify",
    new Map([
      ["failed", "검증 명령이 실패했다"],
      ["dirty", "커밋 안 한 변경이 있다"],
      ["moved", "검증하는 동안 커밋이 바뀌었다"],
    ]),
  ],
]);

/** 어느 게이트에서 와도 뜻이 같은 까닭이다. */
export const SHARED_REASON_WORDS: ReadonlyMap<string, string> = new Map([
  ["nodocs", "설계 문서가 없다"],
  ["prci", "PR의 CI가 대신 본다"],
  ["cached", "앞의 결과를 다시 썼다"],
]);

export const NO_REASON_WORD = "까닭이 기록에 없음";
export const NOT_CHECKED_WORD = "검사하지 못했다";
